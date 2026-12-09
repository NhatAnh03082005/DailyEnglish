using System.Globalization;
using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;

namespace DailyEnglish.Api.Modules.Leaderboard;

internal static class LeaderboardEndpoints
{
    public static void MapLeaderboard(this WebApplication app) =>
        app.MapGet("/api/leaderboard", Read).WithTags("Leaderboard").WithName("getLeaderboard").RequireAuthorization()
            .Produces<RankingPage>().Produces(400).Produces(401);

    private static async Task<IResult> Read(string? metric, string? period, string? category, string? page, string? pageSize,
        HttpContext http, CatalogDbContext db, CancellationToken ct)
    {
        http.Response.Headers.CacheControl = "private, no-store";
        metric ??= "xp";
        period ??= "current";
        if (metric is not ("xp" or "toeic" or "ielts" or "targets" or "mastered" or "improvement") ||
            period is not ("current" or "last" or "all-time") || period == "all-time" && metric != "xp" ||
            !int.TryParse(page ?? "1", NumberStyles.None, CultureInfo.InvariantCulture, out var index) ||
            !int.TryParse(pageSize ?? "10", NumberStyles.None, CultureInfo.InvariantCulture, out var size) ||
            index is < 1 or > 10000 || size is < 1 or > 50)
            return InvalidFilter(http);

        category ??= metric switch
        {
            "toeic" or "improvement" => "toeic-full",
            "ielts" => "ielts-academic-reading",
            _ => null,
        };
        var scoring = PracticeScoring.ForRanking(category);
        var categoryIsValid = metric switch
        {
            "toeic" => scoring is not null && category!.StartsWith("toeic-", StringComparison.Ordinal),
            "ielts" => scoring is not null && category!.StartsWith("ielts-", StringComparison.Ordinal),
            "improvement" => scoring is not null,
            _ => category is null,
        };
        if (!categoryIsValid) return InvalidFilter(http);

        var filter = new RankingFilter(metric, period, category, scoring?.Version, index, size);
        return Results.Ok(await LeaderboardQuery.Read(db, AttemptEndpoints.Viewer(http.User), filter, DateTimeOffset.UtcNow, ct));
    }

    private static IResult InvalidFilter(HttpContext http) =>
        AuthEndpoints.Error(http, 400, "invalid_leaderboard_filter", "Bộ lọc bảng xếp hạng không hợp lệ.");
}
