using DailyEnglish.Api.Auth;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal sealed record PracticeBookmark(Guid UserId, Guid TestId, DateTimeOffset SavedAt)
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<PracticeBookmark>(entry =>
        {
            entry.ToTable("practice_bookmarks");
            entry.HasKey(x => new { x.UserId, x.TestId });
            entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId);
            entry.HasOne<PracticeTest>().WithMany().HasForeignKey(x => x.TestId);
        });
    }
}

internal sealed record SetPracticeBookmark(bool? Saved);
