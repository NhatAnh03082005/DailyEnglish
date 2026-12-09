using DailyEnglish.Api.Auth;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Lumi;

internal sealed class LearnerLumi(Guid userId)
{
    public Guid UserId { get; init; } = userId;
    public int Level { get; set; } = 1;
    public string? EquippedItemKey { get; set; }
}

internal sealed record LumiUnlock(Guid UserId, string ItemKey, DateTimeOffset UnlockedAt);

internal static class LumiMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<LumiUnlock>(entry =>
        {
            entry.ToTable("lumi_unlocks");
            entry.HasKey(x => new { x.UserId, x.ItemKey });
            entry.Property(x => x.ItemKey).HasMaxLength(32);
            entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<LearnerLumi>(entry =>
        {
            entry.ToTable("learner_lumi", table => table.HasCheckConstraint("ck_lumi_level", "\"Level\" BETWEEN 1 AND 5"));
            entry.HasKey(x => x.UserId);
            entry.HasOne<ApplicationUser>().WithOne().HasForeignKey<LearnerLumi>(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            entry.Property(x => x.EquippedItemKey).HasMaxLength(32);
            entry.HasOne<LumiUnlock>().WithMany().HasForeignKey(x => new { x.UserId, x.EquippedItemKey }).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
