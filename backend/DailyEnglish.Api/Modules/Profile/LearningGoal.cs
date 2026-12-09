using DailyEnglish.Api.Auth;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Profile;

internal sealed class LearningGoal
{
    public Guid UserId { get; init; }
    public required string Exam { get; init; }
    public decimal Target { get; set; }
    public DateOnly Deadline { get; set; }

    public static bool IsValidTarget(string exam, decimal? value) => exam switch
    {
        "toeic" => value is >= 10 and <= 990 && value % 5 == 0,
        "ielts" => value is >= .5m and <= 9 && value % .5m == 0,
        _ => false,
    };

    public static void Configure(ModelBuilder model) => model.Entity<LearningGoal>(entry =>
    {
        entry.ToTable("learner_goals", table => table.HasCheckConstraint("ck_learner_goals_target", """
            ("Exam" = 'toeic' AND "Target" BETWEEN 10 AND 990 AND mod("Target", 5) = 0)
            OR ("Exam" = 'ielts' AND "Target" BETWEEN 0.5 AND 9 AND mod("Target", 0.5) = 0)
            """));
        entry.HasKey(x => new { x.UserId, x.Exam });
        entry.Property(x => x.Exam).HasMaxLength(8);
        entry.Property(x => x.Target).HasPrecision(5, 1);
        entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId);
    });
}

internal sealed record GoalView(string Exam, decimal Target, DateOnly Deadline);
internal sealed record GoalList(DateOnly Today, GoalView[] Goals);
