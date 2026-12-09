using DailyEnglish.Api.Catalog;

namespace DailyEnglish.Api.Practice;

internal sealed record PracticeSelection(string Scope, string? Skill = null, int? Part = null,
    int? QuestionCount = null, string? QuestionType = null)
{
    public bool IsValid(string exam) => (exam, Scope) switch
    {
        ("toeic", "full") => Skill is null && Part is null && QuestionCount is null && QuestionType is null,
        ("toeic", "skill") => IsSkill && Part is null && QuestionCount is null && QuestionType is null,
        ("toeic" or "ielts", "part") => Skill is null && Part is >= 1 and <= 7 && QuestionCount is null && QuestionType is null,
        ("toeic", "mini") => IsSkill && QuestionCount is 10 or 25 or 50 && QuestionType is null &&
            (Part is null || (Skill == "listening" ? Part is >= 1 and <= 4 : Part is >= 5 and <= 7)),
        ("ielts", "mini") => Skill is null && Part is null && QuestionCount is >= 1 and < 40 && QuestionType is null,
        ("ielts", "type") => Skill is null && Part is null && QuestionCount is null &&
            QuestionType is "multiple-choice" or "true-false-not-given" or "matching-headings" or "matching"
                or "completion" or "form-completion" or "note-completion",
        _ => false,
    };

    private bool IsSkill => Skill is "listening" or "reading";

    public string Key() => $"{Scope}:{Skill}:{Part ?? 0}:{QuestionCount ?? 0}:{QuestionType}";

    public static PracticeSelection? Read(string? key)
    {
        if (key is null) return null;
        var parts = key.Split(':');
        return new(parts[0], parts[1] == "" ? null : parts[1], Positive(parts[2]), Positive(parts[3]),
            parts[4] == "" ? null : parts[4]);
    }

    private static int? Positive(string input) => int.TryParse(input, out var value) && value > 0 ? value : null;

    public int Minutes(PracticeTestVersion version, int count) => Scope switch
    {
        "skill" => Skill == "listening" ? 45 : 75,
        "mini" or "type" or "part" => Math.Max(1, (int)Math.Ceiling((double)version.SuggestedMinutes * count / version.Questions.Count)),
        _ => version.SuggestedMinutes,
    };

    public (PracticeQuestion[] Questions, int[] Sizes) Select(PracticeTestVersion version)
    {
        var eligible = version.Questions.OrderBy(question => question.Position)
            .Where(question => (Skill == null || (Skill == "listening" ? question.Part is >= 1 and <= 4 : question.Part is >= 5 and <= 7)) &&
                (Part == null || question.Part == Part) &&
                (QuestionType == null || question.QuestionType == QuestionType)).ToArray();
        if (Scope == "skill" && eligible.Length != 100 ||
            Scope == "full" && (eligible.Length != 200 || eligible.Count(question => question.Part is >= 1 and <= 4) != 100 ||
                eligible.Count(question => question.Part is >= 5 and <= 7) != 100))
            return ([], []);
        if (Scope != "mini") return (eligible, []);

        // Add full stimulus groups while recording reachable sizes and a path to each size.
        var groups = eligible.GroupBy(question => question.PassageId ?? question.ListeningClipId ?? question.Id)
            .Select(group => group.ToArray()).ToArray();
        var paths = new int[]?[eligible.Length + 1];
        paths[0] = [];
        for (int group = 0; group < groups.Length; group++)
        {
            var size = groups[group].Length;
            for (var count = eligible.Length - size; count >= 0; count--)
                if (paths[count] is { } path && paths[count + size] is null)
                    paths[count + size] = [.. path, group];
        }
        var target = QuestionCount!.Value;
        var selected = target < paths.Length && paths[target] is { } matching
            ? matching.SelectMany(group => groups[group]).OrderBy(question => question.Position).ToArray() : [];
        return (selected, Enumerable.Range(1, eligible.Length).Where(size => paths[size] is not null).ToArray());
    }
}
