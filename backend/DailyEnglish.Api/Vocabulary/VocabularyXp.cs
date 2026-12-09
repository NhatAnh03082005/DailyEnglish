using DailyEnglish.Api.Data;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal static class VocabularyXp
{
    private static readonly int[] MasteryMilestones = [5, 10, 25, 50, 100];

    public static async Task<int> Award(CatalogDbContext db, LearnerWord word, WordExercise exercise, bool correct,
        bool masteredNow, DateTimeOffset now, CancellationToken ct)
    {
        Task<int> Grant(string kind, string key, int value) => XpLedger.Grant(db, word.UserId, XpLedger.Vocabulary,
            exercise.QuizId, exercise.Id, kind, key, now, value, ct);
        var xp = 0;
        var day = XpLedger.UtcDay(now);
        if (correct && !word.XpGranted)
            xp += await Grant("word-new", word.Id.ToString("D"), 10);
        if (correct && word.MemoryStatus is "remembered" or "mastered" && word.DueAt <= now &&
            word.LastCorrectAt is { } last && now - last >= TimeSpan.FromDays(1))
        {
            var key = $"{word.Id:D}:{day}";
            var due = await Grant("word-due", key, 4);
            xp += due;
            if (due > 0)
            {
                var scheduled = word.DueAt - last;
                if (scheduled >= TimeSpan.FromDays(7)) xp += await Grant("word-recall-7", key, 6);
                else if (scheduled >= TimeSpan.FromDays(3)) xp += await Grant("word-recall-3", key, 3);
            }
        }

        if (masteredNow)
        {
            var count = 1 + await db.LearnerWords.CountAsync(x => x.UserId == word.UserId && x.MemoryStatus == "mastered", ct);
            if (MasteryMilestones.Contains(count)) xp += await Grant("word-mastery", $"milestone:{count}", 15);
        }

        var quiz = await db.WordQuizzes.FindAsync([exercise.QuizId], ct);
        if (quiz?.StartedAt is { } started && now - started >= TimeSpan.FromSeconds(6))
        {
            var others = await db.WordExercises.Where(x => x.QuizId == quiz.Id && x.Id != exercise.Id)
                .GroupBy(x => x.QuizId).Select(group => new
                {
                    Total = group.Count(),
                    Answered = group.Count(x => x.AnsweredAt != null),
                    Correct = group.Count(x => x.WasCorrect == true),
                }).SingleOrDefaultAsync(ct);
            if (others is { Total: >= 2 } && others.Answered == others.Total &&
                100 * (others.Correct + (correct ? 1 : 0)) >= 70 * (others.Total + 1) &&
                (now - started).TotalSeconds >= 2 * (others.Total + 1))
            {
                var meaningful = await XpLedger.ForActivity(db, word.UserId, XpLedger.Vocabulary, quiz.Id)
                    .CountAsync(x => x.Kind == "word-new" || x.Kind == "word-due", ct);
                if (meaningful >= 2) xp += await Grant("quiz-completion", $"{quiz.Exam}:{day}", 5);
            }
        }
        return xp;
    }
}
