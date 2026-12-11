using DailyEnglish.Api.Data;
using DailyEnglish.Api.Modules.Lumi;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;
using System.Security.Claims;

namespace DailyEnglish.Api.Vocabulary;

internal static class VocabularyEndpoints
{
    public static void MapVocabulary(this WebApplication app)
    {
        app.MapGet("/api/attempts/{attemptId:guid}/vocabulary", AttemptVocabulary.List).RequireAuthorization()
            .WithTags("Vocabulary").WithName("listAttemptVocabulary").Produces<AttemptVocabularyPage>()
            .Produces(400).Produces(404).Produces(409);
        var group = app.MapGroup("/api/vocabulary").WithTags("Vocabulary").RequireAuthorization();
        group.MapGet("/words", ListWords).WithName("listVocabularyWords").Produces<SavedWord[]>().Produces(400);
        group.MapGet("/words/media/{wordId:guid}/audio", WordAudio)
            .WithName("readVocabularyWordAudio").Produces(200, contentType: "audio/mpeg").Produces(404);
        group.MapGet("/quiz/{quizId:guid}", ReadQuiz).WithName("readVocabularyQuiz").Produces<WordQuizView>().Produces(404);
        group.MapGet("/quiz/{quizId:guid}/media/{exerciseId:guid}/audio", QuizAudio)
            .WithName("readVocabularyQuizAudio").Produces(200, contentType: "audio/mpeg").Produces(404);
        var changes = group.MapGroup("").AddEndpointFilter(async (call, next) =>
        {
            var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
                ?? (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
            return origin is not null && string.Equals(call.HttpContext.Request.Headers.Origin, origin, StringComparison.Ordinal)
                ? await next(call) : Error(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
        });
        changes.MapPost("/words", SaveWord).WithName("saveVocabularyWord").Produces<SavedWord>(201)
            .Produces(400).Produces(403).Produces(404).Produces(409);
        changes.MapPost("/sets/{setId:guid}/words", SaveSetWord).WithName("savePublishedVocabularyWord")
            .Produces<SavedWord>(201).Produces(403).Produces(404);
        changes.MapPost("/quiz", StartQuiz).WithName("startVocabularyQuiz").Produces<WordQuizView>(201)
            .Produces(400).Produces(403).Produces(404).Produces(409);
        changes.MapPost("/quiz/answers", Answer).WithName("submitVocabularyAnswer").Produces<WordAnswerResult>()
            .Produces(400).Produces(403).Produces(404).Produces(409);
    }

    private static async Task<IResult> ListWords(string? exam, string? source, string? memoryStatus, bool? due, bool? reviewMistakes,
        ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (!ValidFilters(exam, source, memoryStatus))
            return Error(400, "invalid_word_filter", "Bộ lọc từ vựng không hợp lệ.");
        var viewer = AttemptEndpoints.Viewer(user);
        var now = DateTimeOffset.UtcNow;
        var words = await FilterWords(db, viewer, exam, source, memoryStatus, due == true, reviewMistakes == true, now)
            .Include(x => x.Entry).Include(x => x.SourceOccurrence)
            .OrderByDescending(x => x.SavedAt).ThenBy(x => x.Lemma).ToArrayAsync(ct);
        return Results.Ok(words.Select(x => View(x, now)).ToArray());
    }

    private static bool ValidFilters(string? exam, string? source, string? status) =>
        exam is (null or "toeic" or "ielts") && source is (null or "mistakes" or "question" or "passage" or "transcript") &&
        status is (null or "new" or "learning" or "remembered" or "mastered");

    private static IQueryable<LearnerWord> FilterWords(CatalogDbContext db, Guid viewer, string? exam, string? source,
        string? status, bool due, bool reviewMistakes, DateTimeOffset now) => db.LearnerWords.AsNoTracking()
        .Where(x => x.UserId == viewer && (exam == null || x.Exam == exam) && (status == null || x.MemoryStatus == status) &&
            (!due || x.DueAt <= now) && (!reviewMistakes || x.IncorrectCount > 0) &&
            (source == null || (source == "mistakes" ? x.FromMistake : x.SourceOccurrence != null && x.SourceOccurrence.Kind == source)));

    private static async Task<IResult> SaveWord(SaveWordRequest request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var lemma = request.Lemma?.Trim().ToLowerInvariant();
        if (request.Exam is not ("toeic" or "ielts") || lemma is not { Length: > 0 and <= 100 } ||
            request.SourceAttemptId == Guid.Empty || request.SourceQuestionId == Guid.Empty || request.SourceOccurrenceId == Guid.Empty)
            return Error(400, "invalid_word", "Từ hoặc nguồn từ không hợp lệ.");
        if (request.SourceOccurrenceId is null && (request.Exam != "toeic" || !PartFiveGlossary.Entries.ContainsKey(lemma)))
            return Error(400, "invalid_word", "Từ hoặc nguồn từ không hợp lệ.");
        var viewer = AttemptEndpoints.Viewer(user);
        var scope = await AttemptVocabulary.Scope(db, viewer, request.SourceAttemptId, ct);
        if (scope is null || scope.Exam != request.Exam)
            return Error(404, "source_not_found", "Không tìm thấy nguồn từ trong bài làm của bạn.");
        var selected = AttemptVocabulary.SelectedQuestions(db, scope).Where(q => q.Id == request.SourceQuestionId);
        VocabularyOccurrence? occurrence = null;
        VocabularyEntry entry;
        string context;
        bool fromMistake;
        if (request.SourceOccurrenceId is { } occurrenceId)
        {
            if (scope.SubmittedAt is null) return Error(409, "attempt_in_progress", "Chỉ lưu từ sau khi nộp bài.");
            occurrence = await db.VocabularyOccurrences.AsNoTracking().Include(row => row.Entry)
                .SingleOrDefaultAsync(row => row.Id == occurrenceId && row.TestVersionId == scope.VersionId && row.EntryLemma == lemma &&
                    selected.Any(q => q.Id == row.QuestionId ||
                        (row.PassageId != null && q.PassageId == row.PassageId) ||
                        (row.ClipId != null && q.ListeningClipId == row.ClipId)), ct);
            if (occurrence is null) return Error(404, "source_not_found", "Không tìm thấy ngữ cảnh từ trong bài làm của bạn.");
            entry = occurrence.Entry;
            context = occurrence.Context;
            var question = await selected.SingleAsync(ct);
            var answer = await db.AttemptAnswers.Where(a => a.AttemptId == request.SourceAttemptId && a.QuestionId == question.Id)
                .Select(a => a.Answer).SingleOrDefaultAsync(ct);
            fromMistake = !AnswerRules.IsCorrect(question, answer);
        }
        else
        {
            var source = await selected.Where(q => q.VocabularyLemma == lemma &&
                    db.PracticeTestVersions.Any(v => v.Id == scope.VersionId && v.PracticeTest.Part == 5))
                .Select(q => new {
                    q.Prompt,
                    Correct = q.Options.Where(o => o.Label == q.CorrectLabel).Select(o => o.Text).Single(),
                    CorrectlyAnswered = db.AttemptAnswers.Any(a => a.AttemptId == request.SourceAttemptId &&
                        a.QuestionId == q.Id && a.Answer == q.CorrectLabel)
                }).SingleOrDefaultAsync(ct);
            if (source is null) return Error(404, "source_not_found", "Không tìm thấy câu nguồn của bạn.");
            if (scope.SubmittedAt is null || source.CorrectlyAnswered)
                return Error(409, "source_not_a_mistake", "Chỉ lưu từ của câu sai hoặc bỏ trống sau khi nộp bài.");
            entry = PartFiveGlossary.Entries[lemma];
            context = source.Prompt.Replace("_____", source.Correct, StringComparison.Ordinal);
            fromMistake = true;
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await Lock(db, $"word:{viewer}:{request.Exam}:{lemma}", ct);
        var word = await db.LearnerWords.Include(x => x.Entry).Include(x => x.SourceOccurrence)
            .SingleOrDefaultAsync(x => x.UserId == viewer && x.Exam == request.Exam && x.Lemma == lemma, ct);
        var now = DatabaseNow();
        SavedWord view;
        if (word is null)
        {
            word = new LearnerWord
            {
                Id = Guid.NewGuid(), UserId = viewer, Lemma = lemma, Exam = request.Exam,
                SourceAttemptId = request.SourceAttemptId, SourceQuestionId = request.SourceQuestionId,
                SourceTitle = scope.Title, Meaning = occurrence?.ContextMeaning ?? entry.Meaning, Phonetic = entry.Phonetic, Context = context,
                EntryLemma = entry.Lemma, SourceOccurrenceId = occurrence?.Id,
                SavedAt = now, DueAt = now, FromMistake = fromMistake,
            };
            db.LearnerWords.Add(word);
            await db.SaveChangesAsync(ct);
            view = View(word, now, entry, occurrence);
        }
        else
        {
            if (fromMistake && !word.FromMistake)
            {
                word.FromMistake = true;
                await db.SaveChangesAsync(ct);
            }
            view = View(word, now);
        }
        await transaction.CommitAsync(ct);
        return Results.Json(view, statusCode: 201);
    }

    private static async Task<IResult> StartQuiz(CreateWordQuiz request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var mode = request.Mode ?? WordQuizRules.ChooseMeaning;
        if (request.SessionId == Guid.Empty || request.Exam is null ||
            !ValidFilters(request.Exam, request.Source, request.MemoryStatus) || !WordQuizRules.IsMode(mode) ||
            request.SetId is not null && (request.SetId == Guid.Empty ||
                request.DueOnly || request.ReviewMistakes || request.Source is not null || request.MemoryStatus is not null))
            return Error(400, "invalid_quiz", "Kỳ thi, dạng câu hoặc bộ lọc kiểm tra không hợp lệ.");
        var viewer = AttemptEndpoints.Viewer(user);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await Lock(db, $"quiz:{request.SessionId}", ct);
        var quiz = await db.WordQuizzes.FindAsync([request.SessionId], ct);
        if (quiz is not null && (quiz.UserId != viewer || quiz.Exam != request.Exam || quiz.DueOnly != request.DueOnly ||
            quiz.Mode != mode || quiz.Source != request.Source || quiz.MemoryStatus != request.MemoryStatus ||
            quiz.ReviewMistakes != request.ReviewMistakes || quiz.SetId != request.SetId))
            return Error(409, "quiz_key_reused", "Mã phiên kiểm tra đã được dùng.");
        if (quiz is null)
        {
            quiz = new(request.SessionId, viewer, request.Exam, request.DueOnly)
            {
                Mode = mode, Source = request.Source, MemoryStatus = request.MemoryStatus, ReviewMistakes = request.ReviewMistakes,
                StartedAt = DatabaseNow(), SetId = request.SetId,
            };
            var lexicon = VocabularyLexicon.Entries.ToArray();
            if (request.SetId is { } setId)
            {
                var set = await PublishedSet(db, setId, ct);
                if (set is null || set.Exam != request.Exam) return Error(404, "set_not_found", "Không tìm thấy bộ từ đã xuất bản cho kỳ thi này.");
                await BuildSetQuiz(db, quiz, set, lexicon, ct);
            }
            else
            {
                var words = FilterWords(db, viewer, request.Exam, request.Source, request.MemoryStatus, request.DueOnly,
                    request.ReviewMistakes, DateTimeOffset.UtcNow).Include(x => x.Entry).Include(x => x.SourceOccurrence)
                    .OrderBy(x => x.DueAt).ThenBy(x => x.Id);
                var position = 0;
                await foreach (var word in words.AsAsyncEnumerable().WithCancellation(ct))
                {
                    var exercise = WordQuizRules.Build(quiz, word, position, lexicon);
                    if (exercise is null) continue;
                    db.WordExercises.Add(exercise);
                    if (++position == 10) break;
                }
            }
            db.WordQuizzes.Add(quiz);
            await db.SaveChangesAsync(ct);
        }
        var view = await QuizView(db, quiz, ct);
        await transaction.CommitAsync(ct);
        return Results.Json(view, statusCode: 201);
    }

    private static Task<VocabularySet?> PublishedSet(CatalogDbContext db, Guid id, CancellationToken ct) =>
        db.Set<VocabularySet>().AsNoTracking().SingleOrDefaultAsync(set =>
            set.Id == id && set.PublishedAt != null, ct);

    private static async Task<IResult> SaveSetWord(Guid setId, SavePublishedWordRequest request, ClaimsPrincipal user,
        CatalogDbContext db, CancellationToken ct)
    {
        var set = await PublishedSet(db, setId, ct);
        if (set is null) return Error(404, "set_not_found", "Không tìm thấy bộ từ đã xuất bản.");
        var occurrence = await VocabularySetEndpoints.SetWords(db, setId).Include(word => word.Entry)
            .SingleOrDefaultAsync(word => word.Id == request.OccurrenceId, ct);
        if (occurrence is null) return Error(404, "source_not_found", "Từ này không có trong bộ từ.");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var now = DatabaseNow();
        var word = await KeepSetWord(db, AttemptEndpoints.Viewer(user), set, occurrence, now, ct);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        var source = word.SourceOccurrenceId == occurrence.Id ? occurrence : word.SourceOccurrence;
        return Results.Json(View(word, now, word.Entry ?? occurrence.Entry, source), statusCode: 201);
    }

    private static async Task<LearnerWord> KeepSetWord(CatalogDbContext db, Guid viewer, VocabularySet set,
        VocabularyOccurrence occurrence, DateTimeOffset now, CancellationToken ct)
    {
        var lemma = occurrence.EntryLemma;
        await Lock(db, $"word:{viewer}:{set.Exam}:{lemma}", ct);
        var existing = await db.LearnerWords.Include(word => word.Entry).Include(word => word.SourceOccurrence)
            .SingleOrDefaultAsync(word => word.UserId == viewer && word.Exam == set.Exam && word.Lemma == lemma, ct);
        if (existing is not null) return existing;

        var word = new LearnerWord
        {
            Id = Guid.NewGuid(), UserId = viewer, Exam = set.Exam, Lemma = lemma, EntryLemma = lemma,
            SourceSetId = set.Id, SourceTitle = set.Title, SourceOccurrenceId = occurrence.Id,
            Meaning = occurrence.ContextMeaning ?? occurrence.Entry.Meaning, Phonetic = occurrence.Entry.Phonetic, Context = occurrence.Context,
            SavedAt = now, DueAt = now,
        };
        db.LearnerWords.Add(word);
        return word;
    }

    private static async Task BuildSetQuiz(CatalogDbContext db, WordQuiz quiz, VocabularySet set,
        VocabularyEntry[] lexicon, CancellationToken ct)
    {
        var occurrences = await VocabularySetEndpoints.SetWords(db, set.Id).Include(word => word.Entry).ToArrayAsync(ct);
        var eligible = occurrences.Where(word => WordQuizRules.CanPractice(quiz.Mode, word))
            .DistinctBy(word => word.EntryLemma).ToArray();
        var words = new Dictionary<string, LearnerWord>(StringComparer.Ordinal);
        var now = DatabaseNow();
        // Acquire word locks in one order even when two sets overlap.
        foreach (var occurrence in eligible.OrderBy(word => word.EntryLemma, StringComparer.Ordinal))
            words.Add(occurrence.EntryLemma, await KeepSetWord(db, quiz.UserId, set, occurrence, now, ct));
        foreach (var (occurrence, position) in eligible.Select((word, index) => (word, index)))
        {
            var word = words[occurrence.EntryLemma];
            db.WordExercises.Add(WordQuizRules.Build(quiz, word, position, lexicon, occurrence)!);
        }
    }

    private static async Task<IResult> ReadQuiz(Guid quizId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        var quiz = await db.WordQuizzes.AsNoTracking().SingleOrDefaultAsync(x => x.Id == quizId && x.UserId == viewer, ct);
        if (quiz is null)
            return Error(404, "quiz_not_found", "Không tìm thấy phiên kiểm tra của bạn.");
        return Results.Ok(await QuizView(db, quiz, ct));
    }

    private static async Task<WordQuizView> QuizView(CatalogDbContext db, WordQuiz quiz, CancellationToken ct)
    {
        var exercises = await db.WordExercises.AsNoTracking().Include(x => x.Word)
            .Where(x => x.QuizId == quiz.Id).OrderBy(x => x.Position).ToArrayAsync(ct);
        var rewards = (await XpLedger.ForActivity(db, quiz.UserId, XpLedger.Vocabulary, quiz.Id).ToArrayAsync(ct))
            .ToLookup(x => x.BusinessId);
        return new(quiz.Id, quiz.Exam, quiz.Mode, exercises.Select(x =>
        {
            var showWord = quiz.Mode == WordQuizRules.ChooseMeaning || x.AnsweredAt is not null;
            return new WordExerciseView(x.Id, x.WordId, showWord ? x.Word.Lemma : null, showWord ? x.Word.Phonetic : null,
                x.Choices, x.Prompt, quiz.Mode == WordQuizRules.Listen ? $"/api/vocabulary/quiz/{quiz.Id}/media/{x.Id}/audio" : null,
                x.AnsweredAt is null ? null : Result(x, XpLedger.Lines(rewards[x.Id])));
        }).ToArray());
    }

    private static async Task<IResult> QuizAudio(Guid quizId, Guid exerciseId, ClaimsPrincipal user,
        CatalogDbContext db, HttpContext http, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        var lemma = await db.WordExercises.Where(x => x.Id == exerciseId && x.QuizId == quizId && x.Word.UserId == viewer &&
                db.WordQuizzes.Any(q => q.Id == quizId && q.UserId == viewer && q.Mode == WordQuizRules.Listen))
            .Select(x => x.Word.Lemma).SingleOrDefaultAsync(ct);
        return Audio(lemma, http);
    }

    private static async Task<IResult> WordAudio(Guid wordId, ClaimsPrincipal user, CatalogDbContext db, HttpContext http, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        var lemma = await db.LearnerWords.Where(x => x.Id == wordId && x.UserId == viewer).Select(x => x.Lemma).SingleOrDefaultAsync(ct);
        return Audio(lemma, http);
    }

    internal static IResult Audio(string? lemma, HttpContext http)
    {
        if (lemma is null || !WordQuizRules.HasAudio(lemma))
            return Error(404, "vocabulary_audio_not_found", "Không tìm thấy audio phát âm.");
        http.Response.Headers[HeaderNames.CacheControl] = "private, no-store";
        return Results.File(WordQuizRules.AudioPath(lemma), "audio/mpeg", enableRangeProcessing: true);
    }

    private static async Task<IResult> Answer(WordAnswerRequest request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (request.Answer is null or { Length: > 120 })
            return Error(400, "invalid_answer", "Câu trả lời không hợp lệ.");
        var viewer = AttemptEndpoints.Viewer(user);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // Serialize all exercises for one word, including submissions from different quiz sessions.
        var rows = await db.LearnerWords.FromSqlInterpolated(
            $"""SELECT * FROM learner_words WHERE "Id" = {request.WordId} AND "UserId" = {viewer} FOR UPDATE""").ToListAsync(ct);
        var word = rows.SingleOrDefault();
        if (word is null) return Error(404, "exercise_not_found", "Không tìm thấy bài kiểm tra của bạn.");
        var exercise = await db.WordExercises.SingleOrDefaultAsync(x => x.Id == request.ExerciseId && x.WordId == word.Id, ct);
        if (exercise is null) return Error(404, "exercise_not_found", "Không tìm thấy bài kiểm tra của bạn.");
        int? choice = null;
        string? typed = null;
        bool correct;
        if (exercise.ExpectedText is not null)
        {
            typed = WordQuizRules.Normalize(request.Answer);
            if (typed is null) return Error(400, "invalid_answer", "Hãy nhập từ cần kiểm tra.");
            var isCloze = exercise.Prompt?.Contains("_____", StringComparison.Ordinal) == true;
            correct = typed == exercise.ExpectedText || isCloze && (word.Exam == "toeic" || word.SourceOccurrenceId is not null) &&
                WordQuizRules.NormalizeCloze(typed) == WordQuizRules.NormalizeCloze(exercise.ExpectedText);
        }
        else
        {
            if (request.Answer is not ("0" or "1" or "2" or "3") || int.Parse(request.Answer) >= exercise.Choices.Length)
                return Error(400, "invalid_choice", "Lựa chọn kiểm tra không hợp lệ.");
            choice = int.Parse(request.Answer);
            correct = choice == exercise.CorrectIndex;
        }
        if (exercise.AnsweredAt is not null)
            return exercise.ChosenIndex == choice && exercise.SubmittedText == typed ? Results.Ok(await ReadResult(db, word, exercise, ct))
                : Error(409, "exercise_answered", "Câu này đã được chấm.");

        await XpLedger.LockUser(db, viewer, ct);
        var now = DatabaseNow();
        var streak = correct ? Math.Min(3, word.CorrectStreak + 1) : 0;
        var masteredNow = streak == 3 && word.MemoryStatus != "mastered";
        exercise.AwardedXp = await VocabularyXp.Award(db, word, exercise, correct, masteredNow, now, ct);
        if (correct)
        {
            word.LastCorrectAt = now;
            word.XpGranted = true;
        }
        if (correct) word.CorrectCount++;
        else word.IncorrectCount++;
        word.CorrectStreak = streak;
        (word.MemoryStatus, word.DueAt) = word.CorrectStreak switch
        {
            0 => ("learning", now.AddMinutes(10)),
            1 => ("remembered", now.AddDays(1)),
            2 => ("remembered", now.AddDays(3)),
            _ => ("mastered", now.AddDays(7)),
        };
        exercise.ChosenIndex = choice;
        exercise.SubmittedText = typed;
        exercise.WasCorrect = correct;
        exercise.MemoryAfter = word.MemoryStatus;
        exercise.DueAfter = word.DueAt;
        exercise.AnsweredAt = now;
        await db.SaveChangesAsync(ct);
        if (exercise.AwardedXp > 0 || masteredNow) await LumiProgression.RefreshLocked(db, viewer, ct);
        var result = await ReadResult(db, word, exercise, ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(result);
    }

    private static Task<int> Lock(CatalogDbContext db, string key, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({key}, 0))", ct);

    private static SavedWord View(LearnerWord word, DateTimeOffset now, VocabularyEntry? entry = null, VocabularyOccurrence? occurrence = null)
    {
        entry ??= word.Entry;
        occurrence ??= word.SourceOccurrence;
        var pronunciation = entry?.PronunciationUrl ?? (WordQuizRules.HasAudio(word.Lemma)
            ? $"/api/vocabulary/words/media/{word.Id}/audio" : null);
        return new(word.Id, word.Lemma, word.Exam, occurrence?.ContextMeaning ?? word.Meaning, word.Phonetic, word.Context, word.SourceAttemptId,
            word.SourceQuestionId, word.SourceTitle, word.MemoryStatus, word.DueAt, word.DueAt <= now,
            word.FromMistake, word.CorrectCount, word.IncorrectCount,
            occurrence?.Kind ?? "mistakes", occurrence?.Id, occurrence?.TestVersionId, occurrence?.Frequency,
            entry?.Definition, entry?.PartOfSpeech, entry?.Example, pronunciation, word.SourceSetId);
    }

    private static async Task<WordAnswerResult> ReadResult(CatalogDbContext db, LearnerWord word, WordExercise exercise, CancellationToken ct)
    {
        var rewards = await XpLedger.ForActivity(db, word.UserId, XpLedger.Vocabulary, exercise.QuizId)
            .Where(x => x.BusinessId == exercise.Id).ToArrayAsync(ct);
        return Result(exercise, XpLedger.Lines(rewards));
    }

    private static WordAnswerResult Result(WordExercise exercise, XpLine[] rewards) => new(exercise.WasCorrect ?? (exercise.ChosenIndex == exercise.CorrectIndex),
        exercise.SubmittedText ?? exercise.ChosenIndex!.Value.ToString(), exercise.ExpectedText ?? exercise.CorrectIndex.ToString(), exercise.MemoryAfter!,
        exercise.DueAfter!.Value, exercise.AwardedXp, rewards);

    private static DateTimeOffset DatabaseNow() => DateTimeOffset.FromUnixTimeMilliseconds(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());

    internal static IResult Error(int status, string code, string message) => Results.Json(new { code, message }, statusCode: status);
}
