using System.Data;
using System.Security.Claims;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal static class ProgressEndpoints
{
    public static void MapProgress(this WebApplication app)
    {
        var group = app.MapGroup("/api/progress").WithTags("Progress").RequireAuthorization();
        group.MapGet("/summary", Summary).WithName("getProgressSummary").Produces<ProgressSummary>();
        group.MapGet("/activities", Activities).WithName("listProgressActivities").Produces<ProgressPage>().Produces(400);
    }

    private static async Task<ProgressSummary> Summary(ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var words = db.LearnerWords.Where(x => x.UserId == viewer);
        var completed = await db.Attempts.CountAsync(x => x.UserId == viewer && x.SubmittedAt != null, ct);
        var saved = await words.CountAsync(ct);
        var mastered = await words.CountAsync(x => x.MemoryStatus == "mastered", ct);
        var xp = await db.Set<PracticeReward>().Where(x => x.UserId == viewer).SumAsync(x => x.Xp, ct)
            + await db.WordExercises.Where(x => x.Word.UserId == viewer && x.AnsweredAt != null).SumAsync(x => x.AwardedXp, ct);
        await transaction.CommitAsync(ct);
        return new(completed, saved, mastered, xp);
    }

    private static async Task<IResult> Activities(string? kind, int? page, int? pageSize, ClaimsPrincipal user,
        CatalogDbContext db, CancellationToken ct)
    {
        var index = page ?? 1;
        var size = pageSize ?? 10;
        if (kind is not (null or "attempt" or "vocabulary") || index is < 1 or > 10000 || size is < 1 or > 50)
            return Results.BadRequest(new { code = "invalid_activity_filter", message = "Bộ lọc lịch sử không hợp lệ." });
        var viewer = AttemptEndpoints.Viewer(user);
        var items = await db.Database.SqlQuery<ProgressActivity>($"""
            SELECT * FROM (
              SELECT r."AttemptId" AS "Id", 'attempt' AS "Kind", t.title AS "Title",
                r."SubmittedAt" AS "OccurredAt", r."CorrectCount" AS "Correct", r."TotalCount" AS "Total", r."AwardedXp" AS "Xp"
              FROM practice_attempt_results r
              JOIN practice_attempts a ON a."Id" = r."AttemptId"
              JOIN practice_test_versions v ON v.id = a."TestVersionId"
              JOIN practice_tests t ON t.id = v.practice_test_id
              WHERE a."UserId" = {viewer}
              UNION ALL
              SELECT e."QuizId", 'vocabulary', 'Kiểm tra từ TOEIC',
                max(e."AnsweredAt"), count(*) FILTER (WHERE e."ChosenIndex" = e."CorrectIndex")::integer, count(*)::integer,
                sum(e."AwardedXp")::integer
              FROM word_exercises e
              JOIN learner_words w ON w."Id" = e."WordId"
              WHERE w."UserId" = {viewer}
              GROUP BY e."QuizId"
              HAVING max(e."AnsweredAt") IS NOT NULL
            ) history
            WHERE history."Kind" = COALESCE({kind}::text, history."Kind")
            ORDER BY "OccurredAt" DESC, "Id" DESC, "Kind"
            OFFSET {(index - 1) * size} LIMIT {size + 1}
            """).ToArrayAsync(ct);
        return Results.Ok(new ProgressPage(index, items.Length > size, items.Take(size).ToArray()));
    }
}

internal sealed record ProgressSummary(int CompletedAttempts, int SavedWords, int MasteredWords, int TotalXp);
internal sealed record ProgressActivity(Guid Id, string Kind, string Title, DateTimeOffset OccurredAt,
    int Correct, int Total, int Xp);
internal sealed record ProgressPage(int Page, bool HasMore, ProgressActivity[] Items);
