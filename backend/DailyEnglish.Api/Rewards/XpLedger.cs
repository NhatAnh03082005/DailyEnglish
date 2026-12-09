using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;
using System.Globalization;

namespace DailyEnglish.Api.Rewards;

internal sealed record XpEntry(Guid UserId, string Kind, string EventKey, string ActivityType, Guid ActivityId,
    Guid BusinessId, string RuleVersion, DateTimeOffset OccurredAt, int Xp);

internal sealed record XpLine(string Kind, int Xp);

internal static class XpLedger
{
    public const string Practice = "attempt";
    public const string Vocabulary = "vocabulary";
    public const string RuleVersion = "b9-v1";

    public static void Configure(ModelBuilder model) => model.Entity<XpEntry>(entry =>
    {
        entry.ToTable("xp_ledger", table => table.HasCheckConstraint("ck_xp_ledger_positive", "\"Xp\" > 0"));
        entry.HasKey(x => new { x.UserId, x.Kind, x.EventKey });
        entry.HasIndex(x => new { x.UserId, x.ActivityType, x.ActivityId });
        entry.HasIndex(x => new { x.UserId, x.OccurredAt });
        entry.HasIndex(x => new { x.OccurredAt, x.UserId });
        entry.Property(x => x.Kind).HasMaxLength(32);
        entry.Property(x => x.EventKey).HasMaxLength(160);
        entry.Property(x => x.ActivityType).HasMaxLength(10);
        entry.Property(x => x.RuleVersion).HasMaxLength(20);
        entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
    });

    // Call in the grading transaction. All rewards for a learner share this lock, including different attempts and quizzes.
    public static Task<int> LockUser(CatalogDbContext db, Guid user, CancellationToken ct)
    {
        var key = $"xp:{user:D}";
        return db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({key}, 0))", ct);
    }

    public static async Task<int> Grant(CatalogDbContext db, Guid user, string activityType, Guid activity, Guid businessId,
        string kind, string key, DateTimeOffset now, int xp, CancellationToken ct)
    {
        var inserted = await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO xp_ledger ("UserId", "Kind", "EventKey", "ActivityType", "ActivityId", "BusinessId", "RuleVersion", "OccurredAt", "Xp")
            VALUES ({user}, {kind}, {key}, {activityType}, {activity}, {businessId}, {RuleVersion}, {now}, {xp})
            ON CONFLICT ("UserId", "Kind", "EventKey") DO NOTHING
            """, ct);
        return inserted == 1 ? xp : 0;
    }

    public static IQueryable<XpEntry> ForActivity(CatalogDbContext db, Guid user, string type, Guid id) =>
        db.XpEntries.Where(x => x.UserId == user && x.ActivityType == type && x.ActivityId == id);

    public static XpLine[] Lines(IEnumerable<XpEntry> entries) => entries.OrderBy(x => x.Kind, StringComparer.Ordinal)
        .GroupBy(x => x.Kind).Select(group => new XpLine(group.Key, group.Sum(x => x.Xp))).ToArray();

    public static string UtcDay(DateTimeOffset timestamp) => timestamp.UtcDateTime.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
