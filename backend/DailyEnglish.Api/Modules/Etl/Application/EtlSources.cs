namespace DailyEnglish.Api.Modules.Etl;

internal sealed record PracticeSource(string Name, string Url, string License, string LicenseUrl, string Changes);

internal sealed record EtlStagingSource(string Kind, string SourceNamespace, string? FixedId,
    string? FixtureUrl, string? Host, bool IsConnector)
{
    public bool MatchesId(string? sourceId)
    {
        if (FixedId is not null) return sourceId == FixedId;
        var prefix = SourceNamespace + ":";
        return sourceId is not null && sourceId.StartsWith(prefix, StringComparison.Ordinal) &&
            sourceId.Length > prefix.Length && sourceId.Length <= prefix.Length + 80 &&
            sourceId.AsSpan(prefix.Length).IndexOfAnyExcept("abcdefghijklmnopqrstuvwxyz0123456789-") < 0;
    }

    public bool MatchesUrl(string? sourceUrl) => FixtureUrl is not null ? sourceUrl == FixtureUrl :
        sourceUrl is { Length: <= 1000 } && !sourceUrl.Any(char.IsWhiteSpace) &&
        Uri.TryCreate(sourceUrl, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps &&
        string.Equals(uri.Host, Host, StringComparison.OrdinalIgnoreCase) && uri.IsDefaultPort &&
        uri.UserInfo.Length == 0 && uri.Query.Length == 0 && uri.Fragment.Length == 0 && uri.AbsolutePath.Length > 1;
}

internal static class EtlSources
{
    public const string FixtureId = "fixture:office-sentences";
    public const string WikibooksId = "wikibooks:b2-prepositions";
    public const string WikibooksJob = "wikibooks-b2-prepositions";
    private const string WikibooksSlug = "etl-wikibooks-b2-prepositions";

    public static string? ForJob(string? job) => job switch
    {
        "office-sentences" or "office-sentences-revised" or "invalid-sentences" => FixtureId,
        WikibooksJob => WikibooksId,
        _ => null,
    };

    public static EtlStagingSource? Staging(string? job) => job switch
    {
        "practice-single-v2" => Fixture(job, "test", "fixture", $"fixture:{job}", false),
        "practice-collection-v2" => Fixture(job, "collection", "fixture", $"fixture:{job}", false),
        "study4-sample-test" => Fixture(job, "test", "study4-sample", null, true),
        "study4-sample-collection" or "study4-sample-collection-revised" => Fixture(job, "collection", "study4-sample", null, true),
        "dol-sample-test" => Fixture(job, "test", "dol-sample", null, true),
        "dol-sample-collection" => Fixture(job, "collection", "dol-sample", null, true),
        "study4-import-test" => new("test", "study4", null, null, "study4.com", true),
        "study4-import-collection" => new("collection", "study4", null, null, "study4.com", true),
        "dol-import-test" => new("test", "dol", null, null, "tuhoc.dolenglish.vn", true),
        "dol-import-collection" => new("collection", "dol", null, null, "tuhoc.dolenglish.vn", true),
        _ => null,
    };

    private static EtlStagingSource Fixture(string job, string kind, string sourceNamespace, string? fixedId, bool isConnector) =>
        new(kind, sourceNamespace, fixedId, $"fixture://dailyenglish/{job}.json", null, isConnector);

    public static string? Slug(string? sourceId) => sourceId switch
    {
        FixtureId => "etl-fixture-office-sentences",
        WikibooksId => WikibooksSlug,
        _ => null,
    };

    public static PracticeSource? Attribution(string slug) => slug == WikibooksSlug
        ? new("Wikibooks · English for B2 Students, Unit 1",
            "https://en.wikibooks.org/wiki/Special:PermanentLink/4682103",
            "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/",
            "DailyEnglish chuyển ví dụ và bài điền giới từ thành câu trắc nghiệm, thêm lựa chọn và giải thích.")
        : null;

    public static string Collection(string slug)
    {
        if (slug == WikibooksSlug) return "wikibooks";
        if (slug == Slug(FixtureId) || slug.StartsWith("etl-v2-study4-sample-", StringComparison.Ordinal) ||
            slug.StartsWith("etl-v2-dol-sample-", StringComparison.Ordinal) ||
            slug.StartsWith("etl-v2-fixture-", StringComparison.Ordinal)) return "etl-fixture";
        if (slug.StartsWith("etl-v2-study4-", StringComparison.Ordinal)) return "study4";
        if (slug.StartsWith("etl-v2-dol-", StringComparison.Ordinal)) return "dol";
        return "dailyenglish";
    }
}
