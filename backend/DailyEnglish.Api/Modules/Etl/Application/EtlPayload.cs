using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace DailyEnglish.Api.Modules.Etl;

internal sealed record EnqueueEtl(string? Fixture, string? SourceUrl, string? Collection);
internal sealed record CompleteEtl(Guid LeaseToken, JsonElement? Draft, string? Error, bool Retryable, EtlImportV2? Import,
    string[]? DiscoveredUrls);
internal sealed record EtlPayload(int SchemaVersion, string? SourceId, string? Title, string? Exam, int Part,
    EtlQuestion[]? Questions,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] EtlSourceSnapshot? SourceSnapshot = null);
internal sealed record EtlSourceSnapshot(string? Sha256, string? ObjectKey, int Size);
internal sealed record EtlQuestion(string? Prompt, string[]? Options, int CorrectIndex, string? Explanation);

internal static class EtlPayloadRules
{
    public static bool Valid(EtlPayload payload) =>
        payload.SchemaVersion == 1 && ValidSource(payload) &&
        Text(payload.Title, 160) && payload.Exam == "toeic" && payload.Part == 5 &&
        payload.Questions is { Length: > 0 and <= 30 } &&
        payload.Questions.All(q => q is not null && Text(q.Prompt, 1000) &&
            q.Options is { Length: 4 } && q.Options.All(o => Text(o, 200)) &&
            q.Options.Distinct(StringComparer.OrdinalIgnoreCase).Count() == 4 &&
            q.CorrectIndex is >= 0 and < 4 && Text(q.Explanation, 1000));

    public static (string Hash, string Json) Serialize(EtlPayload payload)
    {
        var normalized = JsonSerializer.SerializeToUtf8Bytes(payload with { SourceSnapshot = null }, JsonSerializerOptions.Web);
        var hash = Convert.ToHexStringLower(SHA256.HashData(normalized));
        return (hash, JsonSerializer.Serialize(payload, JsonSerializerOptions.Web));
    }

    private static bool ValidSource(EtlPayload payload) => payload.SourceId switch
    {
        EtlSources.FixtureId => payload.SourceSnapshot is null,
        EtlSources.WikibooksId => payload.SourceSnapshot is { Sha256.Length: 64, Size: > 0 and <= 32768 } snapshot &&
            snapshot.Sha256.All(c => char.IsAsciiHexDigitLower(c)) &&
            snapshot.ObjectKey == $"wikibooks/b2-prepositions/{snapshot.Sha256}.json",
        _ => false,
    };

    private static bool Text(string? value, int max) =>
        value is not null && value.Length <= max && !string.IsNullOrWhiteSpace(value);
}
