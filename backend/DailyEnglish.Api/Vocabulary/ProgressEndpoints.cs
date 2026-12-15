using System.Data;
using System.Security.Claims;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Modules.Profile;
using DailyEnglish.Api.Modules.Lumi;
using DailyEnglish.Api.Modules.Leaderboard;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal static class ProgressEndpoints
{
    public static void MapProgress(this WebApplication app)
    {
        var group = app.MapGroup("/api/progress").WithTags("Progress").RequireAuthorization();
        group.MapGet("/summary", Summary).WithName("getProgressSummary").Produces<ProgressSummary>();
        group.MapGet("/home", Home).WithName("getHomeProgress").Produces<HomeProgress>();
        group.MapGet("/activities", Activities).WithName("listProgressActivities").Produces<ProgressPage>().Produces(400);
    }

    private static async Task<ProgressSummary> Summary(ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        var now = DateTimeOffset.UtcNow;
        await LumiProgression.Ensure(db, viewer, ct);
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var summary = await Summarize(db, viewer, now, ct);
        await transaction.CommitAsync(ct);
        return summary;
    }

    private static async Task<HomeProgress> Home(ClaimsPrincipal user, CatalogDbContext db, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "private, no-store";
        var viewer = AttemptEndpoints.Viewer(user);
        var now = DateTimeOffset.UtcNow;
        await LumiProgression.Ensure(db, viewer, ct);
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var summary = await Summarize(db, viewer, now, ct);
        var dueWords = await db.LearnerWords.CountAsync(word => word.UserId == viewer && word.DueAt <= now, ct);
        int? weeklyXpRank = null;
        if (summary.WeeklyXp > 0)
        {
            var ranking = await LeaderboardQuery.Read(db, viewer, new("xp", "current", null, null, 1, 1), now, ct);
            weeklyXpRank = ranking.Viewer?.Rank;
        }
        var attempts = await db.Attempts.AsNoTracking()
            .Where(a => a.UserId == viewer && a.SubmittedAt == null && (a.ExpiresAt == null || a.ExpiresAt > now))
            .Where(a => db.AvailablePracticeVersions.Any(version => version.Id == a.TestVersionId))
            .OrderByDescending(a => a.StartedAt).ThenByDescending(a => a.Id).Take(5)
            .Select(a => new
            {
                a.Id, a.ExpiresAt, a.SelectionKey, a.SourceAttemptId,
                Title = a.TestVersion.PublishedTitle ?? a.TestVersion.PracticeTest.Title,
                a.TestVersion.PracticeTest.Exam, a.TestVersion.PracticeTest.Part, a.TestVersion.PracticeTest.Skill,
                TotalQuestions = a.QuestionIds == null ? a.TestVersion.Questions.Count : a.QuestionIds.Length,
                AnsweredQuestions = db.AttemptAnswers.Count(answer => answer.AttemptId == a.Id && answer.Answer != ""),
            }).ToArrayAsync(ct);
        await transaction.CommitAsync(ct);

        var resumable = attempts.Select(a =>
        {
            var selection = PracticeSelection.Read(a.SelectionKey);
            var part = selection?.Scope == "part" ? selection.Part!.Value : a.Part;
            return new HomeAttempt(a.Id, a.Title, a.Exam, part, a.Skill, selection, a.ExpiresAt,
                a.AnsweredQuestions, a.TotalQuestions, a.SourceAttemptId != null);
        }).ToArray();
        return new(summary, dueWords, resumable, weeklyXpRank);
    }

    private static async Task<ProgressSummary> Summarize(CatalogDbContext db, Guid viewer, DateTimeOffset now, CancellationToken ct)
    {
        var today = StudyCalendar.Day(now);
        var weekStart = StudyCalendar.StartOfWeek(today);
        var words = db.LearnerWords.Where(x => x.UserId == viewer);
        var completed = await db.Attempts.CountAsync(x => x.UserId == viewer && x.SubmittedAt != null, ct);
        var saved = await words.CountAsync(ct);
        var mastered = await words.CountAsync(x => x.MemoryStatus == "mastered", ct);
        var entries = db.XpEntries.Where(x => x.UserId == viewer);
        var xp = await entries.SumAsync(x => x.Xp, ct);
        var weeklyXp = await entries.Where(x => x.OccurredAt >= weekStart && x.OccurredAt <= now).SumAsync(x => x.Xp, ct);
        var records = await entries.CountAsync(x => x.Kind == "personal-record", ct);
        var results = from attempt in db.Attempts
            join result in db.AttemptResults on attempt.Id equals result.AttemptId
            where attempt.UserId == viewer && attempt.SourceAttemptId == null
            select new { Result = result, attempt.TargetCorrect };
        var targets = await results.CountAsync(row => row.Result.TargetMet ?? row.Result.CorrectCount >= row.TargetCorrect, ct);
        var scored = results.Select(row => row.Result).Where(result => result.CorrectCount > 0 && result.SubmittedAt <= now);
        var best = await scored.GroupBy(_ => 1).Select(group => new ProgressBestScores(
            group.Max(x => x.ToeicTotalScore), group.Max(x => x.ListeningScore), group.Max(x => x.ReadingScore),
            group.Max(x => x.ReadingBand), group.Max(x => x.ListeningBand))).SingleOrDefaultAsync(ct)
            ?? new ProgressBestScores(null, null, null, null, null);
        var goals = await SummarizeGoals(db, viewer, scored, best, today, ct);
        var (streak, weeklyActivities) = await StudyCalendar.Activity(db, viewer, today, now, weekStart, ct);
        var lumi = await LumiProgression.ReadSummary(db, viewer, ct);
        return new(completed, saved, mastered, xp, targets, records, streak, weeklyXp, weeklyActivities, today, best, goals, lumi);
    }

    private static async Task<GoalProgress[]> SummarizeGoals(CatalogDbContext db, Guid viewer, IQueryable<ScoredAttempt> scored,
        ProgressBestScores best, DateOnly today, CancellationToken ct)
    {
        var goals = await db.LearningGoals.Where(goal => goal.UserId == viewer).OrderByDescending(goal => goal.Exam).ToArrayAsync(ct);
        var summaries = new List<GoalProgress>(goals.Length);
        foreach (var goal in goals)
        {
            var expired = goal.Deadline < today;
            decimal? score;
            if (expired)
            {
                var cutoff = StudyCalendar.StartOfDay(goal.Deadline.AddDays(1));
                var within = scored.Where(result => result.SubmittedAt < cutoff);
                score = goal.Exam == "toeic"
                    ? await within.MaxAsync(result => (decimal?)result.ToeicTotalScore, ct)
                    : await within.MaxAsync(result => result.ReadingBand ?? result.ListeningBand, ct);
            }
            else score = goal.Exam == "toeic" ? best.ToeicTotal : best.BestIeltsBand;

            var status = score >= goal.Target ? "achieved" : expired ? "expired" : "active";
            summaries.Add(new(goal.Exam, goal.Target, goal.Deadline, score, status));
        }
        return summaries.ToArray();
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
            WITH awards AS (
              SELECT "ActivityType", "ActivityId", sum("Xp")::integer AS "Xp"
              FROM xp_ledger WHERE "UserId" = {viewer} GROUP BY "ActivityType", "ActivityId"
            ), history AS (
              SELECT r."AttemptId" AS "Id", 'attempt' AS "Kind",
                CASE WHEN a."SourceAttemptId" IS NULL THEN COALESCE(v.published_title, t.title)
                  ELSE 'Luyện lại câu sai · ' || COALESCE(v.published_title, t.title) END AS "Title", t.exam AS "Exam",
                r."SubmittedAt" AS "OccurredAt", r."CorrectCount" AS "Correct", r."TotalCount" AS "Total"
              FROM practice_attempt_results r
              JOIN practice_attempts a ON a."Id" = r."AttemptId"
              JOIN practice_test_versions v ON v.id = a."TestVersionId"
              JOIN practice_tests t ON t.id = v.practice_test_id
              WHERE a."UserId" = {viewer}
              UNION ALL
              SELECT e."QuizId", 'vocabulary', 'Kiểm tra từ ' || upper(q."Exam"), q."Exam",
                max(e."AnsweredAt"), count(*) FILTER (WHERE COALESCE(e."WasCorrect", e."ChosenIndex" = e."CorrectIndex"))::integer, count(*)::integer
              FROM word_exercises e
              JOIN learner_words w ON w."Id" = e."WordId"
              JOIN word_quizzes q ON q."Id" = e."QuizId"
              WHERE w."UserId" = {viewer}
              GROUP BY e."QuizId", q."Exam"
              HAVING max(e."AnsweredAt") IS NOT NULL
            )
            SELECT history.*, COALESCE(awards."Xp", 0) AS "Xp" FROM history
            LEFT JOIN awards ON awards."ActivityType" = history."Kind" AND awards."ActivityId" = history."Id"
            WHERE history."Kind" = COALESCE({kind}::text, history."Kind")
            ORDER BY history."OccurredAt" DESC, history."Id" DESC, history."Kind"
            OFFSET {(index - 1) * size} LIMIT {size + 1}
            """).ToArrayAsync(ct);
        return Results.Ok(new ProgressPage(index, items.Length > size, items.Take(size).ToArray()));
    }
}

internal sealed record ProgressSummary(int CompletedAttempts, int SavedWords, int MasteredWords, int TotalXp, int TargetsMet,
    int PersonalRecords, int StreakDays, int WeeklyXp, int WeeklyActivities, DateOnly Today, ProgressBestScores BestScores,
    GoalProgress[] Goals, LumiSummary Lumi);
internal sealed record ProgressBestScores(int? ToeicTotal, int? ToeicListening, int? ToeicReading, decimal? IeltsReading, decimal? IeltsListening)
{
    internal decimal? BestIeltsBand => IeltsReading > IeltsListening ? IeltsReading : IeltsListening ?? IeltsReading;
}
internal sealed record GoalProgress(string Exam, decimal Target, DateOnly Deadline, decimal? Best, string Status);
internal sealed record ProgressActivity(Guid Id, string Kind, string Title, string Exam, DateTimeOffset OccurredAt,
    int Correct, int Total, int Xp);
internal sealed record ProgressPage(int Page, bool HasMore, ProgressActivity[] Items);
internal sealed record HomeProgress(ProgressSummary Summary, int DueWords, HomeAttempt[] ActiveAttempts, int? WeeklyXpRank);
internal sealed record HomeAttempt(Guid Id, string Title, string Exam, int Part, string? Skill, PracticeSelection? Selection,
    DateTimeOffset? ExpiresAt, int AnsweredQuestions, int TotalQuestions, bool IsRetry);
