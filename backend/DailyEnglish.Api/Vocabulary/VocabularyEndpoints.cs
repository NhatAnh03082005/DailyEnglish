using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace DailyEnglish.Api.Vocabulary;

internal static class VocabularyEndpoints
{
    public static void MapVocabulary(this WebApplication app)
    {
        var group = app.MapGroup("/api/vocabulary").WithTags("Vocabulary").RequireAuthorization();
        group.MapGet("/words", ListWords).WithName("listVocabularyWords").Produces<SavedWord[]>();
        group.MapGet("/quiz/{quizId:guid}", ReadQuiz).WithName("readVocabularyQuiz").Produces<WordQuizView>().Produces(404);
        var changes = group.MapGroup("").AddEndpointFilter(async (call, next) =>
        {
            var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
                ?? (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
            return origin is not null && string.Equals(call.HttpContext.Request.Headers.Origin, origin, StringComparison.Ordinal)
                ? await next(call) : Error(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
        });
        changes.MapPost("/words", SaveWord).WithName("saveVocabularyWord").Produces<SavedWord>(201)
            .Produces(400).Produces(403).Produces(404).Produces(409);
        changes.MapPost("/quiz", StartQuiz).WithName("startVocabularyQuiz").Produces<WordQuizView>(201)
            .Produces(400).Produces(403).Produces(409);
        changes.MapPost("/quiz/answers", Answer).WithName("submitVocabularyAnswer").Produces<WordAnswerResult>()
            .Produces(400).Produces(403).Produces(404).Produces(409);
    }

    private static async Task<IResult> ListWords(string? exam, string? source, string? memoryStatus, bool? due,
        ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (exam is not (null or "toeic" or "ielts") || source is not (null or "mistakes") ||
            memoryStatus is not (null or "new" or "learning" or "remembered" or "mastered"))
            return Error(400, "invalid_word_filter", "Bộ lọc từ vựng không hợp lệ.");
        var viewer = AttemptEndpoints.Viewer(user);
        var now = DateTimeOffset.UtcNow;
        var words = await db.LearnerWords.AsNoTracking().Where(x => x.UserId == viewer &&
                (exam == null || x.Exam == exam) && (memoryStatus == null || x.MemoryStatus == memoryStatus) &&
                (due != true || x.DueAt <= now))
            .OrderByDescending(x => x.SavedAt).ThenBy(x => x.Lemma).ToArrayAsync(ct);
        return Results.Ok(words.Select(x => View(x, now)).ToArray());
    }

    private static async Task<IResult> SaveWord(SaveWordRequest request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var lemma = request.Lemma?.Trim().ToLowerInvariant();
        if (request.Exam != "toeic" || lemma == null || !PartFiveGlossary.Entries.TryGetValue(lemma, out var entry) ||
            request.SourceAttemptId == Guid.Empty || request.SourceQuestionId == Guid.Empty)
            return Error(400, "invalid_word", "Từ hoặc nguồn từ không hợp lệ.");
        var viewer = AttemptEndpoints.Viewer(user);
        var source = await db.Attempts.AsNoTracking()
            .Where(x => x.Id == request.SourceAttemptId && x.UserId == viewer)
            .SelectMany(x => x.TestVersion.Questions.Where(q => q.Id == request.SourceQuestionId && q.VocabularyLemma == lemma &&
                x.TestVersion.PracticeTest.Exam == request.Exam && x.TestVersion.PracticeTest.Part == 5)
                .Select(q => new {
                    x.SubmittedAt, x.TestVersion.PracticeTest.Title, q.Prompt,
                    Correct = q.Options.Where(o => o.Label == q.CorrectLabel).Select(o => o.Text).Single(),
                    CorrectlyAnswered = db.AttemptAnswers.Any(a => a.AttemptId == x.Id && a.QuestionId == q.Id && a.Answer == q.CorrectLabel)
                })).SingleOrDefaultAsync(ct);
        if (source is null) return Error(404, "source_not_found", "Không tìm thấy câu nguồn của bạn.");
        if (source.SubmittedAt is null || source.CorrectlyAnswered)
            return Error(409, "source_not_a_mistake", "Chỉ lưu từ của câu sai hoặc bỏ trống sau khi nộp bài.");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await Lock(db, $"word:{viewer}:{request.Exam}:{lemma}", ct);
        var word = await db.LearnerWords.SingleOrDefaultAsync(x => x.UserId == viewer && x.Exam == request.Exam && x.Lemma == lemma, ct);
        var now = DatabaseNow();
        if (word is null)
        {
            word = new LearnerWord
            {
                Id = Guid.NewGuid(), UserId = viewer, Lemma = lemma, Exam = request.Exam,
                SourceAttemptId = request.SourceAttemptId, SourceQuestionId = request.SourceQuestionId,
                SourceTitle = source.Title, Meaning = entry.Meaning, Phonetic = entry.Phonetic,
                Context = source.Prompt.Replace("_____", source.Correct, StringComparison.Ordinal),
                SavedAt = now, DueAt = now,
            };
            db.LearnerWords.Add(word);
            await db.SaveChangesAsync(ct);
        }
        await transaction.CommitAsync(ct);
        return Results.Json(View(word, now), statusCode: 201);
    }

    private static async Task<IResult> StartQuiz(CreateWordQuiz request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (request.SessionId == Guid.Empty || request.Exam is not "toeic")
            return Error(400, "invalid_quiz", "Chọn đúng bộ TOEIC để bắt đầu kiểm tra.");
        var viewer = AttemptEndpoints.Viewer(user);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await Lock(db, $"quiz:{request.SessionId}", ct);
        var quiz = await db.WordQuizzes.FindAsync([request.SessionId], ct);
        if (quiz is not null && (quiz.UserId != viewer || quiz.Exam != request.Exam || quiz.DueOnly != request.DueOnly))
            return Error(409, "quiz_key_reused", "Mã phiên kiểm tra đã được dùng.");
        if (quiz is null)
        {
            var now = DateTimeOffset.UtcNow;
            var words = await db.LearnerWords.Where(x => x.UserId == viewer && x.Exam == request.Exam &&
                    (!request.DueOnly || x.DueAt <= now))
                .OrderBy(x => x.DueAt).ThenBy(x => x.Id).Take(10).ToArrayAsync(ct);
            quiz = new(request.SessionId, viewer, request.Exam, request.DueOnly);
            db.WordQuizzes.Add(quiz);
            for (int position = 0; position < words.Length; position++)
            {
                var word = words[position];
                var (choices, correct) = PartFiveGlossary.Choices(word);
                db.WordExercises.Add(new WordExercise
                {
                    Id = Guid.NewGuid(), QuizId = quiz.Id, WordId = word.Id,
                    Position = position, Choices = choices, CorrectIndex = correct,
                });
            }
            await db.SaveChangesAsync(ct);
        }
        var view = await QuizView(db, quiz.Id, ct);
        await transaction.CommitAsync(ct);
        return Results.Json(view, statusCode: 201);
    }

    private static async Task<IResult> ReadQuiz(Guid quizId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        if (!await db.WordQuizzes.AnyAsync(x => x.Id == quizId && x.UserId == viewer, ct))
            return Error(404, "quiz_not_found", "Không tìm thấy phiên kiểm tra của bạn.");
        return Results.Ok(await QuizView(db, quizId, ct));
    }

    private static async Task<WordQuizView> QuizView(CatalogDbContext db, Guid id, CancellationToken ct)
    {
        var exercises = await db.WordExercises.AsNoTracking().Include(x => x.Word)
            .Where(x => x.QuizId == id).OrderBy(x => x.Position).ToArrayAsync(ct);
        return new(id, exercises.Select(x => new WordExerciseView(x.Id, x.WordId, x.Word.Lemma,
            x.Word.Phonetic, x.Choices, x.ChosenIndex == null ? null : Result(x))).ToArray());
    }

    private static async Task<IResult> Answer(WordAnswerRequest request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (request.Answer is not ("0" or "1" or "2" or "3"))
            return Error(400, "invalid_choice", "Lựa chọn kiểm tra không hợp lệ.");
        var choice = int.Parse(request.Answer);
        var viewer = AttemptEndpoints.Viewer(user);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // Serialize all exercises for one word, including submissions from different quiz sessions.
        var rows = await db.LearnerWords.FromSqlInterpolated(
            $"""SELECT * FROM learner_words WHERE "Id" = {request.WordId} AND "UserId" = {viewer} FOR UPDATE""").ToListAsync(ct);
        var word = rows.SingleOrDefault();
        if (word is null) return Error(404, "exercise_not_found", "Không tìm thấy bài kiểm tra của bạn.");
        var exercise = await db.WordExercises.SingleOrDefaultAsync(x => x.Id == request.ExerciseId && x.WordId == word.Id, ct);
        if (exercise is null) return Error(404, "exercise_not_found", "Không tìm thấy bài kiểm tra của bạn.");
        if (exercise.ChosenIndex is { } previous)
            return previous == choice ? Results.Ok(Result(exercise))
                : Error(409, "exercise_answered", "Câu này đã được chấm.");

        var correct = choice == exercise.CorrectIndex;
        var now = DatabaseNow();
        word.CorrectStreak = correct ? Math.Min(3, word.CorrectStreak + 1) : 0;
        (word.MemoryStatus, word.DueAt) = word.CorrectStreak switch
        {
            0 => ("learning", now.AddMinutes(10)),
            1 => ("remembered", now.AddDays(1)),
            2 => ("remembered", now.AddDays(3)),
            _ => ("mastered", now.AddDays(7)),
        };
        exercise.AwardedXp = correct && !word.XpGranted ? 10 : 0;
        word.XpGranted |= exercise.AwardedXp > 0;
        exercise.ChosenIndex = choice;
        exercise.MemoryAfter = word.MemoryStatus;
        exercise.DueAfter = word.DueAt;
        exercise.AnsweredAt = now;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(Result(exercise));
    }

    private static Task<int> Lock(CatalogDbContext db, string key, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({key}, 0))", ct);

    private static SavedWord View(LearnerWord word, DateTimeOffset now) => new(word.Id, word.Lemma, word.Exam,
        word.Meaning, word.Phonetic, word.Context, word.SourceAttemptId, word.SourceQuestionId, word.SourceTitle,
        word.MemoryStatus, word.DueAt, word.DueAt <= now);

    private static WordAnswerResult Result(WordExercise exercise) => new(exercise.ChosenIndex == exercise.CorrectIndex,
        exercise.ChosenIndex!.Value.ToString(), exercise.CorrectIndex.ToString(), exercise.MemoryAfter!,
        exercise.DueAfter!.Value, exercise.AwardedXp);

    private static DateTimeOffset DatabaseNow() => DateTimeOffset.FromUnixTimeMilliseconds(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());

    private static IResult Error(int status, string code, string message) => Results.Json(new { code, message }, statusCode: status);
}
