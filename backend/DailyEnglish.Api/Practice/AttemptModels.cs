using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;
using System.Text.Json.Serialization;

namespace DailyEnglish.Api.Practice;

internal sealed class Attempt
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public Guid TestVersionId { get; init; }
    public Guid? SourceAttemptId { get; init; }
    public string? SelectionKey { get; init; }
    public Guid[]? QuestionIds { get; init; }
    public PracticeTestVersion TestVersion { get; init; } = null!;
    public int? TargetCorrect { get; init; }
    public decimal? TargetValue { get; init; }
    public string? ScoreVersion { get; init; }
    public string Mode { get; init; } = "";
    public DateTimeOffset StartedAt { get; init; }
    public DateTimeOffset? ExpiresAt { get; set; }
    public DateTimeOffset? ListeningCompletedAt { get; set; }
    public int Revision { get; set; }
    public DateTimeOffset? SubmittedAt { get; set; }
}

internal sealed record AttemptAnswer(Guid AttemptId, Guid QuestionId, string Answer, int Revision);
internal sealed record AnswerMutation(Guid AttemptId, Guid ClientMutationId, Guid QuestionId, string Answer,
    int BaseRevision, int Revision, DateTimeOffset SavedAt);
internal sealed record ScoredAttempt(Guid AttemptId, int CorrectCount, int TotalCount, int AwardedXp,
    DateTimeOffset SubmittedAt, Guid? SubmissionKey, decimal? ReadingBand = null, decimal? ListeningBand = null,
    bool? TargetMet = null, int? ListeningCorrect = null, int? ListeningTotal = null, int? ListeningScore = null,
    int? ReadingCorrect = null, int? ReadingTotal = null, int? ReadingScore = null, int? ToeicTotalScore = null,
    string? XpEligibility = null);
internal sealed record PracticeReward(Guid UserId, Guid TestVersionId, Guid AttemptId, int Xp);

internal static class AttemptMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<Attempt>(entry =>
        {
            entry.ToTable("practice_attempts", table => table.HasCheckConstraint("ck_practice_attempt_target", """
                ("TargetCorrect" IS NOT NULL AND "TargetCorrect" > 0 AND "TargetValue" IS NULL)
                OR ("TargetCorrect" IS NULL AND "TargetValue" IS NOT NULL AND "TargetValue" > 0 AND "ScoreVersion" IS NOT NULL)
                """));
            entry.HasKey(x => x.Id);
            entry.Property(x => x.Mode).HasMaxLength(10);
            entry.Property(x => x.SelectionKey).HasMaxLength(80);
            entry.Property(x => x.ScoreVersion).HasMaxLength(48);
            entry.Property(x => x.TargetValue).HasPrecision(5, 1);
            entry.HasIndex(x => new { x.UserId, x.TestVersionId, x.StartedAt });
            entry.HasOne<Auth.ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne(x => x.TestVersion).WithMany().HasForeignKey(x => x.TestVersionId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<Attempt>().WithMany().HasForeignKey(x => x.SourceAttemptId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<AttemptAnswer>(entry =>
        {
            entry.ToTable("practice_attempt_answers");
            entry.HasKey(x => new { x.AttemptId, x.QuestionId });
            entry.HasOne<Attempt>().WithMany().HasForeignKey(x => x.AttemptId);
            entry.HasOne<PracticeQuestion>().WithMany().HasForeignKey(x => x.QuestionId).OnDelete(DeleteBehavior.Restrict);
            entry.Property(x => x.Answer).HasMaxLength(120);
        });
        model.Entity<AnswerMutation>(entry =>
        {
            entry.ToTable("practice_answer_mutations");
            entry.HasKey(x => new { x.AttemptId, x.ClientMutationId });
            entry.HasOne<Attempt>().WithMany().HasForeignKey(x => x.AttemptId);
            entry.Property(x => x.Answer).HasMaxLength(120);
        });
        model.Entity<ScoredAttempt>(entry =>
        {
            entry.ToTable("practice_attempt_results");
            entry.HasKey(x => x.AttemptId);
            entry.HasIndex(x => x.SubmittedAt);
            entry.HasOne<Attempt>().WithOne().HasForeignKey<ScoredAttempt>(x => x.AttemptId);
            entry.Property(x => x.ReadingBand).HasPrecision(2, 1);
            entry.Property(x => x.ListeningBand).HasPrecision(2, 1);
        });
        model.Entity<PracticeReward>(entry =>
        {
            entry.ToTable("practice_rewards");
            entry.HasKey(x => new { x.UserId, x.TestVersionId });
            entry.HasOne<Attempt>().WithOne().HasForeignKey<PracticeReward>(x => x.AttemptId);
        });
    }
}

internal sealed record CreateAttemptRequest(Guid TestId, int? TargetCorrect, string? Mode, int? TimeLimitMinutes,
    PracticeSelection? Selection = null, ScoreTarget? Target = null);
internal sealed record RetryMistakesRequest(int TargetCorrect, int? TimeLimitMinutes);
internal sealed record SaveAnswerRequest(Guid QuestionId, string? Answer, Guid ClientMutationId, int BaseRevision);
internal sealed record QuestionOption(string Id, string Label, string Text);
internal sealed record ChoiceGroup(Guid Id, int Size);
internal sealed record ReadingPassage(Guid Id, string Title, string[] Documents,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ReadingTable[]? Tables = null)
{
    public static ReadingPassage? From(PracticePassage? passage) =>
        passage is null ? null : new(passage.Id, passage.Title, passage.Documents, ReadingTableLayout.Read(passage.TableLayout));
}
internal sealed record AttemptQuestion(Guid Id, int Order, string Prompt, QuestionOption[] Options,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ReadingPassage? Passage,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ListeningClip? Listening,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? QuestionType,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? MaxWords,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? Part = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ChoiceGroup? ChoiceGroup = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? SourceGroup = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? SourceDirections = null);
internal sealed record ListeningClip(Guid Id, bool HasImage,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Title);
internal sealed record ListeningTranscript(Guid ClipId, bool HasImage, int[] QuestionOrders, string[] Lines, bool IsAutomatic,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Title);
internal sealed record SavedAnswer(Guid QuestionId, string Answer);
internal sealed record AttemptSnapshot(Guid Id, string Status, int Revision, int? TargetCorrect,
    DateTimeOffset StartedAt, DateTimeOffset? ExpiresAt, DateTimeOffset ServerNow, string Mode,
    PracticeTestSummary Test, AttemptQuestion[] Questions, SavedAnswer[] Answers,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ScoreTarget? Target = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ScoreReference? Scoring = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? SourceAttemptId = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? FullListeningClipId = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? ToeicPhase = null);
internal sealed record AnswerReceipt(Guid AcceptedMutationId, int ServerRevision, DateTimeOffset SavedAt);
internal sealed record AnswerConflict(string Code, string Message, int ServerRevision, SavedAnswer? ServerAnswer);
internal sealed record AttemptResult(Guid AttemptId, string Status, int CorrectCount, int TotalCount, int? TargetCorrect,
    bool TargetMet, int AwardedXp, DateTimeOffset SubmittedAt, PracticeTestSummary Test,
    XpLine[] Rewards, string? XpEligibility,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] decimal? ReadingBand = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] decimal? ListeningBand = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ScoreTarget? Target = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ScoreReference? Scoring = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] SkillScore? Listening = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] SkillScore? Reading = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? ToeicTotalScore = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? SourceAttemptId = null);
internal sealed record Mistake(Guid QuestionId, int Order, string Prompt, string? SelectedAnswer, string CorrectAnswer,
    string Explanation, string? SelectedText, string CorrectText, string? VocabularyLemma, bool VocabularySaved,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    ReadingPassage? Passage, bool IsCorrect, QuestionOption[] Options,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? ImageId = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? Part = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? SourceGroup = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? SourceDirections = null);
internal sealed record AttemptReview(Mistake[] Questions, int MistakeCount,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? ActiveRetryId = null);
