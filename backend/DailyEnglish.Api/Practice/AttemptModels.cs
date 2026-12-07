using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Practice;

internal sealed class Attempt
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public Guid TestVersionId { get; init; }
    public PracticeTestVersion TestVersion { get; init; } = null!;
    public int TargetCorrect { get; init; }
    public string Mode { get; init; } = "";
    public DateTimeOffset StartedAt { get; init; }
    public DateTimeOffset? ExpiresAt { get; init; }
    public int Revision { get; set; }
    public DateTimeOffset? SubmittedAt { get; set; }
}

internal sealed record AttemptAnswer(Guid AttemptId, Guid QuestionId, string Answer, int Revision);
internal sealed record AnswerMutation(Guid AttemptId, Guid ClientMutationId, Guid QuestionId, string Answer,
    int BaseRevision, int Revision, DateTimeOffset SavedAt);
internal sealed record ScoredAttempt(Guid AttemptId, int CorrectCount, int TotalCount, int AwardedXp,
    DateTimeOffset SubmittedAt, Guid? SubmissionKey);
internal sealed record PracticeReward(Guid UserId, Guid TestVersionId, Guid AttemptId, int Xp);

internal static class AttemptMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<Attempt>(entry =>
        {
            entry.ToTable("practice_attempts");
            entry.HasKey(x => x.Id);
            entry.Property(x => x.Mode).HasMaxLength(10);
            entry.HasIndex(x => new { x.UserId, x.TestVersionId, x.StartedAt });
            entry.HasOne<Auth.ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne(x => x.TestVersion).WithMany().HasForeignKey(x => x.TestVersionId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<AttemptAnswer>(entry =>
        {
            entry.ToTable("practice_attempt_answers");
            entry.HasKey(x => new { x.AttemptId, x.QuestionId });
            entry.HasOne<Attempt>().WithMany().HasForeignKey(x => x.AttemptId);
            entry.HasOne<PracticeQuestion>().WithMany().HasForeignKey(x => x.QuestionId).OnDelete(DeleteBehavior.Restrict);
            entry.Property(x => x.Answer).HasMaxLength(1);
        });
        model.Entity<AnswerMutation>(entry =>
        {
            entry.ToTable("practice_answer_mutations");
            entry.HasKey(x => new { x.AttemptId, x.ClientMutationId });
            entry.HasOne<Attempt>().WithMany().HasForeignKey(x => x.AttemptId);
            entry.Property(x => x.Answer).HasMaxLength(1);
        });
        model.Entity<ScoredAttempt>(entry =>
        {
            entry.ToTable("practice_attempt_results");
            entry.HasKey(x => x.AttemptId);
            entry.HasOne<Attempt>().WithOne().HasForeignKey<ScoredAttempt>(x => x.AttemptId);
        });
        model.Entity<PracticeReward>(entry =>
        {
            entry.ToTable("practice_rewards");
            entry.HasKey(x => new { x.UserId, x.TestVersionId });
            entry.HasOne<Attempt>().WithOne().HasForeignKey<PracticeReward>(x => x.AttemptId);
        });
    }
}

internal sealed record CreateAttemptRequest(Guid TestId, int TargetCorrect, string? Mode, int? TimeLimitMinutes);
internal sealed record SaveAnswerRequest(Guid QuestionId, string? Answer, Guid ClientMutationId, int BaseRevision);
internal sealed record QuestionOption(string Id, string Label, string Text);
internal sealed record AttemptQuestion(Guid Id, int Order, string Prompt, QuestionOption[] Options);
internal sealed record SavedAnswer(Guid QuestionId, string Answer);
internal sealed record AttemptSnapshot(Guid Id, string Status, int Revision, int TargetCorrect,
    DateTimeOffset StartedAt, DateTimeOffset? ExpiresAt, DateTimeOffset ServerNow, string Mode,
    PracticeTestSummary Test, AttemptQuestion[] Questions, SavedAnswer[] Answers);
internal sealed record AnswerReceipt(Guid AcceptedMutationId, int ServerRevision, DateTimeOffset SavedAt);
internal sealed record AnswerConflict(string Code, string Message, int ServerRevision, SavedAnswer? ServerAnswer);
internal sealed record AttemptResult(Guid AttemptId, string Status, int CorrectCount, int TotalCount, int TargetCorrect,
    bool TargetMet, int AwardedXp, DateTimeOffset SubmittedAt, PracticeTestSummary Test);
internal sealed record Mistake(Guid QuestionId, int Order, string Prompt, string? SelectedAnswer, string CorrectAnswer,
    string Explanation, string? SelectedText, string CorrectText, string? VocabularyLemma, bool VocabularySaved);
