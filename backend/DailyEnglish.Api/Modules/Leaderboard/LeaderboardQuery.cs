using DailyEnglish.Api.Data;
using DailyEnglish.Api.Modules.Profile;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Leaderboard;

internal sealed record RankingPeriod(DateOnly? StartsOn, DateOnly? EndsBefore)
{
    public static RankingPeriod For(string period, DateTimeOffset now)
    {
        if (period == "all-time") return new RankingPeriod(null, null);
        var monday = StudyCalendar.Day(StudyCalendar.StartOfWeek(StudyCalendar.Day(now)));
        var start = period == "last" ? monday.AddDays(-7) : monday;
        return new(start, start.AddDays(7));
    }
}

internal sealed record RankingFilter(string Metric, string Period, string? Category, string? ScoreVersion, int Page, int PageSize);
internal sealed record RankingEntry(int Rank, string DisplayName, decimal Score, bool IsYou);
internal sealed record RankingPage(string Metric, string Period, string? Category, RankingPeriod Window,
    int Page, int PageSize, int Total, RankingEntry[] Items, RankingEntry[] Podium, RankingEntry? Viewer, int? ViewerPage);

internal static class LeaderboardQuery
{
    public static async Task<RankingPage> Read(CatalogDbContext db, Guid viewer, RankingFilter filter,
        DateTimeOffset now, CancellationToken ct)
    {
        var window = RankingPeriod.For(filter.Period, now);
        var starts = window.StartsOn is { } start ? StudyCalendar.StartOfDay(start) : DateTimeOffset.UnixEpoch;
        var ends = window.EndsBefore is { } end ? StudyCalendar.StartOfDay(end) : DateTimeOffset.MaxValue;
        var scoreStarts = filter.Metric == "improvement"
            ? StudyCalendar.StartOfDay(window.StartsOn!.Value.AddDays(-7)) : starts;
        var offset = (filter.Page - 1) * filter.PageSize;

        var rows = await db.Database.SqlQuery<RankedRow>($"""
            WITH ledger AS (
              SELECT "UserId", CASE WHEN {filter.Metric} = 'xp' THEN sum("Xp") ELSE count(*) END AS "Score"
              FROM xp_ledger
              WHERE ("OccurredAt" >= {starts} AND "OccurredAt" < {ends} AND "OccurredAt" <= {now})
                AND ({filter.Metric} = 'xp' OR ({filter.Metric} = 'targets' AND "Kind" = 'target-met'))
              GROUP BY "UserId"
            ), first_mastery AS (
              SELECT w."UserId", count(*) AS "Score"
              FROM (
                SELECT "WordId"
                FROM word_exercises
                WHERE {filter.Metric} = 'mastered'
                  AND "MemoryAfter" = 'mastered' AND "AnsweredAt" < {ends} AND "AnsweredAt" <= {now}
                GROUP BY "WordId"
                HAVING min("AnsweredAt") >= {starts}
              ) learned
              JOIN learner_words w ON w."Id" = learned."WordId"
              GROUP BY w."UserId"
            ), best_scores AS (
              SELECT a."UserId",
                max(score.value) FILTER (WHERE r."SubmittedAt" >= {starts}) AS current_score,
                max(score.value) FILTER (WHERE r."SubmittedAt" < {starts}) AS previous_score
              FROM practice_attempt_results r
              JOIN practice_attempts a ON a."Id" = r."AttemptId"
              CROSS JOIN LATERAL (
                SELECT CASE {filter.Category ?? ""}
                  WHEN 'toeic-full' THEN r."ToeicTotalScore"
                  WHEN 'toeic-listening' THEN r."ListeningScore"
                  WHEN 'toeic-reading' THEN r."ReadingScore"
                  WHEN 'ielts-listening' THEN r."ListeningBand"
                  WHEN 'ielts-academic-reading' THEN r."ReadingBand"
                  WHEN 'ielts-general-reading' THEN r."ReadingBand"
                END::numeric AS value
              ) score
              WHERE {filter.Metric} IN ('toeic', 'ielts', 'improvement') AND a."ScoreVersion" = {filter.ScoreVersion ?? ""}
                AND r."SubmittedAt" >= {scoreStarts} AND r."SubmittedAt" < {ends} AND r."SubmittedAt" <= {now}
                AND a."SourceAttemptId" IS NULL AND r."CorrectCount" > 0
                AND (r."XpEligibility" = 'eligible' OR (r."XpEligibility" IS NULL AND r."AwardedXp" > 0))
                AND score.value IS NOT NULL
              GROUP BY a."UserId"
            ), scores AS (
              SELECT * FROM ledger
              UNION ALL SELECT * FROM first_mastery
              UNION ALL SELECT "UserId", CASE WHEN {filter.Metric} = 'improvement' THEN current_score - previous_score ELSE current_score END
                FROM best_scores
            ), ranked AS (
              SELECT u."DisplayName", s."Score", s."UserId" = {viewer} AS "IsYou",
                rank() OVER (ORDER BY s."Score" DESC)::int AS "Rank",
                row_number() OVER (ORDER BY s."Score" DESC, s."UserId")::int AS "Position",
                count(*) OVER ()::int AS "Total"
              FROM scores s
              JOIN "AspNetUsers" u ON u."Id" = s."UserId"
              WHERE s."Score" > 0 AND EXISTS (
                SELECT 1 FROM "AspNetUserRoles" membership
                JOIN "AspNetRoles" roles ON roles."Id" = membership."RoleId"
                WHERE membership."UserId" = u."Id" AND roles."NormalizedName" = 'LEARNER'
              )
            )
            SELECT * FROM ranked
            WHERE "IsYou" OR "Position" <= 3 OR ("Position" > {offset} AND "Position" <= {offset + filter.PageSize})
            ORDER BY "Position"
            """).ToArrayAsync(ct);

        var own = rows.SingleOrDefault(row => row.IsYou);
        return new(filter.Metric, filter.Period, filter.Category, window, filter.Page, filter.PageSize,
            rows.FirstOrDefault()?.Total ?? 0,
            rows.Where(row => row.Position > offset && row.Position <= offset + filter.PageSize).Select(row => row.Entry()).ToArray(),
            rows.Where(row => row.Position <= 3).Select(row => row.Entry()).ToArray(),
            own?.Entry(), own is null ? null : (own.Position - 1) / filter.PageSize + 1);
    }

    private sealed record RankedRow(string DisplayName, decimal Score, bool IsYou, int Rank, int Position, int Total)
    {
        public RankingEntry Entry() => new(Rank, DisplayName, Score, IsYou);
    }
}
