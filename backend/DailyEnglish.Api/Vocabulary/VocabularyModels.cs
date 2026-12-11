using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal sealed class LearnerWord
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public string Exam { get; init; } = "";
    public string Lemma { get; init; } = "";
    public string Meaning { get; init; } = "";
    public string Phonetic { get; init; } = "";
    public string Context { get; init; } = "";
    public Guid? SourceAttemptId { get; init; }
    public Guid? SourceQuestionId { get; init; }
    public Guid? SourceSetId { get; init; }
    public string SourceTitle { get; init; } = "";
    public string? EntryLemma { get; init; }
    public VocabularyEntry? Entry { get; init; }
    public Guid? SourceOccurrenceId { get; init; }
    public VocabularyOccurrence? SourceOccurrence { get; init; }
    public DateTimeOffset SavedAt { get; init; }
    public bool FromMistake { get; set; }
    public DateTimeOffset DueAt { get; set; }
    public string MemoryStatus { get; set; } = "new";
    public int CorrectStreak { get; set; }
    public int CorrectCount { get; set; }
    public int IncorrectCount { get; set; }
    public bool XpGranted { get; set; }
    public DateTimeOffset? LastCorrectAt { get; set; }
}

internal sealed record WordQuiz(Guid Id, Guid UserId, string Exam, bool DueOnly)
{
    public string Mode { get; init; } = WordQuizRules.ChooseMeaning;
    public string? Source { get; init; }
    public string? MemoryStatus { get; init; }
    public bool ReviewMistakes { get; init; }
    public Guid? SetId { get; init; }
    public DateTimeOffset? StartedAt { get; init; }
}

internal sealed class WordExercise
{
    public Guid Id { get; init; }
    public Guid QuizId { get; init; }
    public Guid WordId { get; init; }
    public LearnerWord Word { get; init; } = null!;
    public int Position { get; init; }
    public string[] Choices { get; init; } = [];
    public int CorrectIndex { get; init; }
    public int? ChosenIndex { get; set; }
    public string? Prompt { get; init; }
    public string? ExpectedText { get; init; }
    public string? SubmittedText { get; set; }
    public bool? WasCorrect { get; set; }
    public string? MemoryAfter { get; set; }
    public DateTimeOffset? DueAfter { get; set; }
    public DateTimeOffset? AnsweredAt { get; set; }
    public int AwardedXp { get; set; }
}

internal static class VocabularyMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<VocabularyEntry>(entry =>
        {
            entry.ToTable("vocabulary_entries");
            entry.HasKey(x => x.Lemma);
            entry.Property(x => x.Lemma).HasMaxLength(100);
            entry.HasData(VocabularyLexicon.Entries);
        });
        model.Entity<VocabularyOccurrence>(entry =>
        {
            entry.ToTable("vocabulary_occurrences", table =>
            {
                table.HasCheckConstraint("ck_vocab_occurrence_source", """
                    ("Kind" = 'question' AND "QuestionId" IS NOT NULL AND "PassageId" IS NULL AND "ClipId" IS NULL) OR
                    ("Kind" = 'passage' AND "QuestionId" IS NULL AND "PassageId" IS NOT NULL AND "ClipId" IS NULL) OR
                    ("Kind" = 'transcript' AND "QuestionId" IS NULL AND "PassageId" IS NULL AND "ClipId" IS NOT NULL)
                    """);
                table.HasCheckConstraint("ck_vocab_occurrence_counts", """
                    "Segment" > 0 AND "Frequency" > 0
                    """);
            });
            entry.HasKey(x => x.Id);
            entry.Property(x => x.Kind).HasMaxLength(12);
            entry.Property(x => x.ContextMeaning).HasMaxLength(400);
            entry.HasIndex(x => new { x.TestVersionId, x.QuestionId, x.Segment, x.EntryLemma })
                .IsUnique().HasFilter("\"QuestionId\" IS NOT NULL");
            entry.HasIndex(x => new { x.TestVersionId, x.PassageId, x.Segment, x.EntryLemma })
                .IsUnique().HasFilter("\"PassageId\" IS NOT NULL");
            entry.HasIndex(x => new { x.TestVersionId, x.ClipId, x.Segment, x.EntryLemma })
                .IsUnique().HasFilter("\"ClipId\" IS NOT NULL");
            entry.HasIndex(x => new { x.TestVersionId, x.Kind, x.EntryLemma });
            entry.HasOne(x => x.TestVersion).WithMany().HasForeignKey(x => x.TestVersionId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<PracticeQuestion>().WithMany().HasForeignKey(x => x.QuestionId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<PracticePassage>().WithMany().HasForeignKey(x => new { x.TestVersionId, x.PassageId }).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<PracticeListeningClip>().WithMany().HasForeignKey(x => new { x.TestVersionId, x.ClipId }).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne(x => x.Entry).WithMany().HasForeignKey(x => x.EntryLemma).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<LearnerWord>(entry =>
        {
            entry.ToTable("learner_words");
            entry.HasKey(x => x.Id);
            entry.HasIndex(x => new { x.UserId, x.Exam, x.Lemma }).IsUnique();
            entry.HasIndex(x => new { x.UserId, x.Exam, x.DueAt });
            entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<Attempt>().WithMany().HasForeignKey(x => x.SourceAttemptId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<PracticeQuestion>().WithMany().HasForeignKey(x => x.SourceQuestionId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<VocabularySet>().WithMany().HasForeignKey(x => x.SourceSetId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne(x => x.Entry).WithMany().HasForeignKey(x => x.EntryLemma).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne(x => x.SourceOccurrence).WithMany().HasForeignKey(x => x.SourceOccurrenceId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<WordQuiz>(entry =>
        {
            entry.ToTable("word_quizzes");
            entry.HasKey(x => x.Id);
            entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<VocabularySet>().WithMany().HasForeignKey(x => x.SetId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<WordExercise>(entry =>
        {
            entry.ToTable("word_exercises");
            entry.HasKey(x => x.Id);
            entry.HasIndex(x => new { x.QuizId, x.Position }).IsUnique();
            entry.HasIndex(x => new { x.WordId, x.AnsweredAt }).HasFilter("\"MemoryAfter\" = 'mastered'");
            entry.HasOne<WordQuiz>().WithMany().HasForeignKey(x => x.QuizId);
            entry.HasOne(x => x.Word).WithMany().HasForeignKey(x => x.WordId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}

internal static class PartFiveGlossary
{
    private static readonly HashSet<string> LegacyLemmas = ["register", "revised", "coordinator", "refund", "deposit"];
    public static readonly IReadOnlyDictionary<string, VocabularyEntry> Entries = VocabularyLexicon.Entries
        .Where(entry => LegacyLemmas.Contains(entry.Lemma)).ToDictionary(entry => entry.Lemma);
}

internal sealed record SaveWordRequest(string? Lemma, string? Exam, Guid SourceAttemptId, Guid SourceQuestionId,
    Guid? SourceOccurrenceId = null);
internal sealed record SavePublishedWordRequest(Guid OccurrenceId);
internal sealed record SavedWord(Guid Id, string Lemma, string Exam, string Meaning, string Phonetic, string Context,
    Guid? SourceAttemptId, Guid? SourceQuestionId, string SourceTitle, string MemoryStatus, DateTimeOffset DueAt, bool IsDue,
    bool FromMistake, int CorrectCount, int IncorrectCount,
    string? SourceKind = null, Guid? SourceOccurrenceId = null, Guid? TestVersionId = null, int? Frequency = null,
    string? Definition = null, string? PartOfSpeech = null, string? Example = null, string? PronunciationUrl = null,
    Guid? SourceSetId = null);
internal sealed record CreateWordQuiz(Guid SessionId, string? Exam, bool DueOnly, string? Mode = null,
    string? Source = null, string? MemoryStatus = null, bool ReviewMistakes = false, Guid? SetId = null);
internal sealed record WordQuizView(Guid Id, string Exam, string Mode, WordExerciseView[] Exercises);
internal sealed record WordExerciseView(Guid ExerciseId, Guid WordId, string? Lemma, string? Phonetic, string[] Options,
    string? Prompt, string? AudioUrl, WordAnswerResult? Result);
internal sealed record WordAnswerRequest(Guid WordId, Guid ExerciseId, string? Answer);
internal sealed record WordAnswerResult(bool Correct, string Answer, string CorrectAnswer, string NewMemoryStatus,
    DateTimeOffset DueAt, int AwardedXp, XpLine[] Rewards);
