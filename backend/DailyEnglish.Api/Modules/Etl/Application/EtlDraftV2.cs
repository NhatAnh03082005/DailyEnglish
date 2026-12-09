using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Practice;

namespace DailyEnglish.Api.Modules.Etl;

internal sealed record EtlDraftV2(int SchemaVersion, string? SourceId, string? Kind, string? Title,
    EtlTestV2[]? Tests, EtlAssetV2[]? Assets);
internal sealed record EtlTestV2(string? SourceTestId, string? Title, string? Exam, string? Skill, string? Track,
    int SuggestedMinutes, EtlSectionV2[]? Sections);
internal sealed record EtlSectionV2(int Number, string? Title, EtlGroupV2[]? Groups);
internal sealed record EtlGroupV2(string? Id, string? Title, string[]? Passage, EtlListeningV2? Listening, EtlQuestionV2[]? Questions);
internal sealed record EtlListeningV2(string? AudioId, string? ImageId, string[]? Transcript);
internal sealed record EtlQuestionV2(string? Type, string? Prompt, string? Explanation,
    string[]? Options, int? CorrectIndex, string[]? AcceptedAnswers, int? MaxWords);
internal sealed record EtlAssetV2(string? Id, string? ContentType, string? Sha256, string? ObjectKey, int Size);
internal sealed record EtlImportV2(string? SourceUrl, string? ParserVersion, EtlSourceSnapshot? Snapshot);

internal static class EtlDraftV2Rules
{
    public const int MaxSnapshotBytes = 24 * 1024 * 1024;
    private const int MaxAudioBytes = 8 * 1024 * 1024;
    private const int MaxImageBytes = 2 * 1024 * 1024;
    private static readonly JsonSerializerOptions Format = new(JsonSerializerOptions.Web)
    {
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public static EtlDraftV2? Read(JsonElement element) => element.Deserialize<EtlDraftV2>(Format);
    public static EtlDraftV2? Read(string json) => JsonSerializer.Deserialize<EtlDraftV2>(json, Format);

    public static string TestHash(EtlTestV2 test, IEnumerable<EtlAssetV2> assets) =>
        Convert.ToHexStringLower(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { test, assets }, Format)));

    public static (string Hash, string Json) Serialize(EtlDraftV2 draft)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(draft with { Assets = [.. draft.Assets!.OrderBy(x => x.Id, StringComparer.Ordinal)] }, Format);
        return (Convert.ToHexStringLower(SHA256.HashData(bytes)), System.Text.Encoding.UTF8.GetString(bytes));
    }

    public static bool ValidImport(EtlImportV2? import, EtlStagingSource source) =>
        import is { Snapshot: { } snapshot } && source.MatchesUrl(import.SourceUrl) &&
        Token(import.ParserVersion) && IsHash(snapshot.Sha256) && snapshot.Size is > 0 and <= MaxSnapshotBytes &&
        snapshot.ObjectKey == $"v2/snapshots/{snapshot.Sha256}.zip";

    public static bool Valid(EtlDraftV2 draft, EtlStagingSource source) => ValidationError(draft, source) is null;

    public static string? ValidationError(EtlDraftV2 draft, EtlStagingSource source)
    {
        if (draft.SchemaVersion != 2 || !source.MatchesId(draft.SourceId) || !Text(draft.Title, 160) ||
            draft.Tests is not { Length: > 0 and <= 20 } ||
            draft.Kind != source.Kind || draft.Kind == "test" && draft.Tests.Length != 1)
            return "Bộ đề không hợp lệ. Kiểm tra định danh nguồn, tiêu đề, loại gói và số lượng đề.";
        if (draft.Assets is not { Length: <= 160 } || draft.Assets.Any(asset => !ValidAsset(asset)))
            return "Danh sách media không hợp lệ. Kiểm tra định dạng, dung lượng và checksum.";
        var assets = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var asset in draft.Assets)
            if (!assets.TryAdd(asset.Id!, asset.ContentType!)) return $"Mã media {asset.Id} bị trùng.";
        var used = new HashSet<string>(StringComparer.Ordinal);
        var tests = new HashSet<string>(StringComparer.Ordinal);
        foreach (var test in draft.Tests)
        {
            if (test is null || !Token(test.SourceTestId) || !tests.Add(test.SourceTestId!))
                return "Mã đề thiếu, sai định dạng hoặc bị trùng.";
            if (TestError(test, assets, used) is { } error) return error;
        }
        return used.Count == assets.Count ? null : "Gói có media chưa được tham chiếu.";
    }

    private static string? TestError(EtlTestV2 test, Dictionary<string, string> assets, HashSet<string> used)
    {
        var location = $"Đề {test.SourceTestId}";
        if (!Text(test.Title, 160) || test.SuggestedMinutes is < 1 or > 120 ||
            test.Sections is not { Length: > 0 and <= 7 }) return $"{location}: kiểm tra tiêu đề, thời lượng và số phần.";
        var (first, last, maxQuestions) = (test.Exam, test.Skill, test.Track) switch
        {
            ("toeic", "listening", null) => (1, 4, 100),
            ("toeic", "reading", null) => (5, 7, 100),
            ("toeic", "listening-reading", null) => (1, 7, 200),
            ("ielts", "listening", null) => (1, 4, 40),
            ("ielts", "reading", "academic" or "general") => (1, 3, 40),
            _ => (0, 0, 0),
        };
        if (maxQuestions == 0) return $"{location}: kỳ thi, kỹ năng hoặc loại Reading không hợp lệ.";
        var lastSection = first - 1;
        var count = 0;
        var groups = new HashSet<string>(StringComparer.Ordinal);
        foreach (var section in test.Sections)
        {
            if (section is null || section.Number <= lastSection || section.Number > last ||
                !Text(section.Title, 160) || section.Groups is not { Length: > 0 and <= 100 })
                return $"{location}: số phần, thứ tự phần, tiêu đề hoặc nhóm câu không hợp lệ.";
            lastSection = section.Number;
            var listening = test.Skill == "listening" || test.Skill == "listening-reading" && section.Number <= 4;
            foreach (var group in section.Groups)
            {
                if (group is null || !Token(group.Id) || !groups.Add(group.Id!) || !Text(group.Title, 160) ||
                    group.Questions is not { Length: > 0 and <= 40 })
                    return $"{location}, phần {section.Number}: mã nhóm, tiêu đề hoặc số câu không hợp lệ.";
                var groupLocation = $"{location}, phần {section.Number}, nhóm {group.Id}";
                if (!ValidContext(test.Exam!, section.Number, group, listening, assets, used))
                    return $"{groupLocation}: passage, transcript hoặc tham chiếu media không hợp lệ.";
                for (var index = 0; index < group.Questions.Length; index++)
                    if (!ValidQuestion(group.Questions[index], test.Exam!, section.Number, listening))
                        return $"{groupLocation}, câu {index + 1}: kiểm tra dạng câu, lựa chọn, đáp án và lời giải.";
                count += group.Questions.Length;
                if (count > maxQuestions) return $"{location}: số câu vượt quá {maxQuestions}.";
            }
        }
        return null;
    }

    private static bool ValidContext(string exam, int section, EtlGroupV2 group, bool listening,
        Dictionary<string, string> assets, HashSet<string> used)
    {
        if (!listening)
            return group.Listening is null && (group.Passage is null ? exam == "toeic" && section == 5 :
                group.Passage is { Length: > 0 and <= 3 } && group.Passage.All(document => Text(document, 12000)));

        return group.Passage is null && group.Listening is { Transcript: { Length: > 0 and <= 100 } transcript } clip &&
            transcript.All(line => Text(line, 1000)) && Use(clip.AudioId, "audio/mpeg") &&
            (clip.ImageId is not null ? Use(clip.ImageId, "image/png") : exam != "toeic" || section != 1);

        bool Use(string? id, string type)
        {
            if (id is null || assets.GetValueOrDefault(id) != type) return false;
            used.Add(id);
            return true;
        }
    }

    private static bool ValidQuestion(EtlQuestionV2? question, string exam, int section, bool listening)
    {
        if (question is null || !Text(question.Prompt, 1000) || !Text(question.Explanation, 1000)) return false;
        var type = question.Type;
        var compatible = exam == "toeic" ? type == "multiple-choice" : listening
            ? type is "multiple-choice" or "matching" or "completion" or "form-completion" or "note-completion"
            : type is "multiple-choice" or "matching" or "true-false-not-given" or "matching-headings" or "completion" or "note-completion";
        if (!compatible) return false;
        if (AnswerRules.IsCompletion(type))
        {
            if (question.Options is not null || question.CorrectIndex is not null || question.MaxWords is not (>= 1 and <= 5) ||
                question.AcceptedAnswers is not { Length: > 0 and <= 12 } answers ||
                !answers.All(answer => Text(answer, 120))) return false;
            var sample = new PracticeQuestion { Prompt = question.Prompt!, Explanation = question.Explanation!,
                QuestionType = type, MaxWords = question.MaxWords };
            return answers.All(answer => AnswerRules.Validate(sample, answer) == answer) &&
                answers.Distinct(StringComparer.OrdinalIgnoreCase).Count() == answers.Length;
        }
        return question.AcceptedAnswers is null && question.MaxWords is null &&
            question.Options is { Length: >= 2 and <= 8 } options &&
            (exam != "toeic" || options.Length == (section == 2 ? 3 : 4)) &&
            options.All(option => Text(option, 240)) &&
            options.Distinct(StringComparer.OrdinalIgnoreCase).Count() == options.Length &&
            question.CorrectIndex is int index && index >= 0 && index < options.Length;
    }

    private static bool ValidAsset(EtlAssetV2? asset)
    {
        if (asset is null || !Token(asset.Id) || !IsHash(asset.Sha256) || asset.Size < 1) return false;
        return asset.ContentType switch
        {
            "audio/mpeg" => asset.Size <= MaxAudioBytes && asset.ObjectKey == $"v2/assets/{asset.Sha256}.mp3",
            "image/png" => asset.Size <= MaxImageBytes && asset.ObjectKey == $"v2/assets/{asset.Sha256}.png",
            _ => false,
        };
    }

    private static bool IsHash(string? hash) => hash is { Length: 64 } && hash.All(char.IsAsciiHexDigitLower);
    private static bool Token(string? text) => text is { Length: > 0 and <= 80 } &&
        text.All(character => char.IsAsciiLetterLower(character) || char.IsAsciiDigit(character) || character == '-');
    private static bool Text(string? text, int max) => text is not null && text.Length <= max && !string.IsNullOrWhiteSpace(text) &&
        !text.Any(character => character == '\0');
}
