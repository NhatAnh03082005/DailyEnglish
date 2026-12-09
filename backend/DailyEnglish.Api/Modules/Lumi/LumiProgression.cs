using DailyEnglish.Api.Data;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Lumi;

internal static class LumiProgression
{
    // Existing accounts are initialized from their real achievements on first use.
    public static async Task Ensure(CatalogDbContext db, Guid owner, CancellationToken ct)
    {
        if (await db.LearnerLumi.AnyAsync(lumi => lumi.UserId == owner, ct)) return;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await XpLedger.LockUser(db, owner, ct);
        await EnsureLocked(db, owner, ct);
        await transaction.CommitAsync(ct);
    }

    public static async Task<LearnerLumi> EnsureLocked(CatalogDbContext db, Guid owner, CancellationToken ct) =>
        await db.LearnerLumi.FindAsync([owner], ct) ?? await RefreshLocked(db, owner, ct);

    // The grading transaction already holds the per-learner XP lock when achievements change.
    public static async Task<LearnerLumi> RefreshLocked(CatalogDbContext db, Guid owner, CancellationToken ct)
    {
        var stats = await ReadStats(db, owner, ct);
        var owned = (await db.LumiUnlocks.Where(item => item.UserId == owner).Select(item => item.ItemKey).ToArrayAsync(ct)).ToHashSet();
        var lumi = await db.LearnerLumi.FindAsync([owner], ct);
        if (lumi is null)
        {
            lumi = new LearnerLumi(owner);
            db.LearnerLumi.Add(lumi);
        }

        var earned = LumiCatalog.Stages.Last(stage => stats.Meets(stage.Requirements));
        lumi.Level = Math.Max(lumi.Level, earned.Level);
        var now = DateTimeOffset.UtcNow;
        foreach (var item in LumiCatalog.Items.Where(item => !owned.Contains(item.Key) && stats.Meets(item.Requirements)))
            db.LumiUnlocks.Add(new LumiUnlock(owner, item.Key, now));
        await db.SaveChangesAsync(ct);
        return lumi;
    }

    public static async Task<LumiStats> ReadStats(CatalogDbContext db, Guid owner, CancellationToken ct)
    {
        var earned = await db.XpEntries.Where(x => x.UserId == owner).GroupBy(_ => 1).Select(group => new
        {
            Xp = group.Sum(x => x.Xp),
            Targets = group.Count(x => x.Kind == "target-met"),
            Records = group.Count(x => x.Kind == "personal-record"),
        }).SingleOrDefaultAsync(ct);
        var mastered = await db.LearnerWords.CountAsync(x => x.UserId == owner && x.MemoryStatus == "mastered", ct);
        return new(earned?.Xp ?? 0, mastered, earned?.Targets ?? 0, earned?.Records ?? 0);
    }

    public static async Task<LumiSummary> ReadSummary(CatalogDbContext db, Guid owner, CancellationToken ct) =>
        Summarize(await db.LearnerLumi.AsNoTracking().SingleAsync(lumi => lumi.UserId == owner, ct));

    public static async Task<LumiState> ReadState(CatalogDbContext db, Guid owner, CancellationToken ct)
    {
        var summary = await ReadSummary(db, owner, ct);
        var stats = await ReadStats(db, owner, ct);
        var unlocked = (await db.LumiUnlocks.Where(item => item.UserId == owner).Select(item => item.ItemKey).ToArrayAsync(ct)).ToHashSet();
        return new(summary, stats, LumiCatalog.Stages,
            LumiCatalog.Items.Select(item => new LumiWardrobeItem(item, unlocked.Contains(item.Key))).ToArray());
    }

    private static LumiSummary Summarize(LearnerLumi lumi) =>
        new(LumiCatalog.Stages[lumi.Level - 1], LumiCatalog.Stages.ElementAtOrDefault(lumi.Level), LumiCatalog.FindItem(lumi.EquippedItemKey));
}
