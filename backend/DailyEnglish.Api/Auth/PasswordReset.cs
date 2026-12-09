using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Auth;

internal sealed class PasswordReset
{
    public Guid UserId { get; init; }
    public required string TokenHash { get; set; }
    public DateTimeOffset RequestedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }

    public static void Configure(ModelBuilder model) => model.Entity<PasswordReset>(entry =>
    {
        entry.ToTable("password_resets");
        entry.HasKey(x => x.UserId);
        entry.Property(x => x.TokenHash).HasMaxLength(64);
        entry.HasIndex(x => x.TokenHash).IsUnique();
        entry.HasOne<ApplicationUser>().WithOne().HasForeignKey<PasswordReset>(x => x.UserId);
    });
}
