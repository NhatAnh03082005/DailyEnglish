using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Practice;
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
    public Guid SourceAttemptId { get; init; }
    public Guid SourceQuestionId { get; init; }
    public string SourceTitle { get; init; } = "";
    public DateTimeOffset SavedAt { get; init; }
    public DateTimeOffset DueAt { get; set; }
    public string MemoryStatus { get; set; } = "new";
    public int CorrectStreak { get; set; }
    public bool XpGranted { get; set; }
}

internal sealed record WordQuiz(Guid Id, Guid UserId, string Exam, bool DueOnly);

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
    public string? MemoryAfter { get; set; }
    public DateTimeOffset? DueAfter { get; set; }
    public DateTimeOffset? AnsweredAt { get; set; }
    public int AwardedXp { get; set; }
}

internal static class VocabularyMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<LearnerWord>(entry =>
        {
            entry.ToTable("learner_words");
            entry.HasKey(x => x.Id);
            entry.HasIndex(x => new { x.UserId, x.Exam, x.Lemma }).IsUnique();
            entry.HasIndex(x => new { x.UserId, x.Exam, x.DueAt });
            entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<Attempt>().WithMany().HasForeignKey(x => x.SourceAttemptId).OnDelete(DeleteBehavior.Restrict);
            entry.HasOne<PracticeQuestion>().WithMany().HasForeignKey(x => x.SourceQuestionId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<WordQuiz>(entry =>
        {
            entry.ToTable("word_quizzes");
            entry.HasKey(x => x.Id);
            entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<WordExercise>(entry =>
        {
            entry.ToTable("word_exercises");
            entry.HasKey(x => x.Id);
            entry.HasIndex(x => new { x.QuizId, x.Position }).IsUnique();
            entry.HasOne<WordQuiz>().WithMany().HasForeignKey(x => x.QuizId);
            entry.HasOne(x => x.Word).WithMany().HasForeignKey(x => x.WordId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}

internal sealed record WordEntry(string Meaning, string Phonetic);

internal static class PartFiveGlossary
{
    public static readonly IReadOnlyDictionary<string, WordEntry> Entries = new Dictionary<string, WordEntry>
    {
        ["register"] = new("đăng ký", "/ˈredʒɪstər/"),
        ["revised"] = new("đã được chỉnh sửa", "/rɪˈvaɪzd/"),
        ["coordinator"] = new("điều phối viên", "/koʊˈɔːrdɪneɪtər/"),
        ["refund"] = new("khoản tiền hoàn lại", "/ˈriːfʌnd/"),
        ["deposit"] = new("tiền đặt cọc", "/dɪˈpɑːzɪt/"),
    };

    public static (string[] Choices, int CorrectIndex) Choices(LearnerWord word)
    {
        var alternatives = Entries.Values.Select(x => x.Meaning).Where(x => x != word.Meaning).ToArray();
        Random.Shared.Shuffle(alternatives);
        var options = alternatives.Take(3).Append(word.Meaning).ToArray();
        Random.Shared.Shuffle(options);
        return (options, Array.IndexOf(options, word.Meaning));
    }
}

internal sealed record SaveWordRequest(string? Lemma, string? Exam, Guid SourceAttemptId, Guid SourceQuestionId);
internal sealed record SavedWord(Guid Id, string Lemma, string Exam, string Meaning, string Phonetic, string Context,
    Guid SourceAttemptId, Guid SourceQuestionId, string SourceTitle, string MemoryStatus, DateTimeOffset DueAt, bool IsDue);
internal sealed record CreateWordQuiz(Guid SessionId, string? Exam, bool DueOnly);
internal sealed record WordQuizView(Guid Id, WordExerciseView[] Exercises);
internal sealed record WordExerciseView(Guid ExerciseId, Guid WordId, string Lemma, string Phonetic, string[] Options,
    WordAnswerResult? Result);
internal sealed record WordAnswerRequest(Guid WordId, Guid ExerciseId, string? Answer);
internal sealed record WordAnswerResult(bool Correct, string Answer, string CorrectAnswer, string NewMemoryStatus,
    DateTimeOffset DueAt, int AwardedXp);
