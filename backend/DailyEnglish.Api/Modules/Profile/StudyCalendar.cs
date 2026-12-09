using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Profile;

internal static class StudyCalendar
{
    public const string ZoneId = "Asia/Ho_Chi_Minh";
    private static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById(ZoneId);

    public static DateOnly Day(DateTimeOffset time) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(time, Zone).DateTime);
    public static DateTimeOffset StartOfDay(DateOnly day) => TimeZoneInfo.ConvertTimeToUtc(day.ToDateTime(TimeOnly.MinValue), Zone);
    public static DateTimeOffset StartOfWeek(DateOnly day) => StartOfDay(day.AddDays(-(((int)day.DayOfWeek + 6) % 7)));

    public static async Task<(int StreakDays, int WeeklyActivities)> Activity(CatalogDbContext db, Guid viewer,
        DateOnly today, DateTimeOffset now, DateTimeOffset weekStart, CancellationToken ct)
    {
        var stats = await db.Database.SqlQuery<CalendarStats>($"""
            WITH activities AS (
              SELECT a."SubmittedAt" AS time, a."Id" AS id, 'attempt' AS kind
              FROM practice_attempts a
              WHERE a."UserId" = {viewer} AND a."SubmittedAt" <= {now} AND EXISTS (
                SELECT 1 FROM practice_attempt_answers answer
                WHERE answer."AttemptId" = a."Id" AND answer."Answer" <> ''
              )
              UNION ALL
              SELECT e."AnsweredAt", e."QuizId", 'vocabulary'
              FROM word_exercises e JOIN learner_words w ON w."Id" = e."WordId"
              WHERE w."UserId" = {viewer} AND e."AnsweredAt" <= {now}
            )
            SELECT ARRAY(SELECT DISTINCT (time AT TIME ZONE {ZoneId})::date FROM activities) AS "Days",
              (SELECT count(DISTINCT (kind, id))::int FROM activities WHERE time >= {weekStart}) AS "WeeklyActivities"
            """).ToArrayAsync(ct);
        var calendar = stats.Single();
        var days = calendar.Days.ToHashSet();
        var streak = 0;
        for (var day = days.Contains(today) ? today : today.AddDays(-1); days.Contains(day); day = day.AddDays(-1))
            streak++;
        return (streak, calendar.WeeklyActivities);
    }

    private sealed record CalendarStats(DateOnly[] Days, int WeeklyActivities);
}
