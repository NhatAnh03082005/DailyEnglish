using System.Security.Claims;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Vocabulary;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Practice;

internal static class AttemptEndpoints
{
    public static void MapAttempts(this WebApplication app)
    {
        var routes = app.MapGroup("/api/attempts").WithTags("Practice").RequireAuthorization();
        var writes = routes.MapGroup("").AddEndpointFilter(async (invocation, next) =>
        {
            var context = invocation.HttpContext;
            var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
                ?? (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
            return origin != null && string.Equals(context.Request.Headers.Origin, origin, StringComparison.Ordinal)
                ? await next(invocation) : Error(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
        });

        writes.MapPost("", Create).WithName("createAttempt").Produces<AttemptSnapshot>(201);
        routes.MapGet("/{attemptId:guid}", Read).WithName("getAttemptSnapshot").Produces<AttemptSnapshot>();
        writes.MapPost("/{attemptId:guid}/answers", Save).WithName("saveAnswer")
            .Produces<AnswerReceipt>().Produces<AnswerConflict>(409);
        writes.MapPost("/{attemptId:guid}/submit", Submit).WithName("submitAttempt").Produces<AttemptResult>();
        routes.MapGet("/{attemptId:guid}/result", ReadResult).WithName("getAttemptResult").Produces<AttemptResult>();
        routes.MapGet("/{attemptId:guid}/mistakes", ReadMistakes).WithName("listAttemptMistakes").Produces<Mistake[]>();
    }

    internal static Guid Viewer(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    internal static async Task ExpireCatalogAttempts(CatalogDbContext db, ClaimsPrincipal user, string exam, int part, CancellationToken ct)
    {
        var viewer = Viewer(user);
        var now = DateTimeOffset.UtcNow;
        var expired = await db.Attempts.AsNoTracking()
            .Where(x => x.UserId == viewer && x.SubmittedAt == null && x.ExpiresAt <= now &&
                x.TestVersion.PracticeTest.Exam == exam && x.TestVersion.PracticeTest.Part == part)
            .Select(x => x.Id).ToArrayAsync(ct);
        foreach (var id in expired)
            await WithAttempt(db, id, user, async attempt =>
            {
                await FinalizeIfExpired(db, attempt, ct);
                return Results.NoContent();
            }, ct);
    }

    private static async Task<IResult> Create(CreateAttemptRequest request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (request.Mode is not ("simulation" or "practice") ||
            (request.Mode == "simulation" && request.TimeLimitMinutes != null) ||
            request.TimeLimitMinutes is < 1 or > 60 || request.TargetCorrect < 1)
            return Error(400, "invalid_setup", "Kiểm tra chế độ, thời lượng và số câu mục tiêu.");

        var viewer = Viewer(user);
        var lockKey = $"practice:{viewer}:{request.TestId}";
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0))", ct);
        var now = DatabaseNow();
        var version = await db.PracticeTestVersions
            .Include(x => x.PracticeTest).Include(x => x.Questions).ThenInclude(x => x.Options)
            .Where(x => x.PracticeTestId == request.TestId && x.PublishedAt != null &&
                x.PracticeTest.Exam == "toeic" && x.PracticeTest.Part == 5)
            .OrderByDescending(x => x.Number).FirstOrDefaultAsync(ct);
        if (version == null) return Error(404, "test_not_found", "Đề Part 5 này không khả dụng.");
        if (request.TargetCorrect > version.Questions.Count)
            return Error(400, "invalid_target", "Mục tiêu vượt quá số câu của đề.");

        var activeId = await db.Attempts.Where(x => x.UserId == viewer && x.TestVersion.PracticeTestId == request.TestId &&
                x.SubmittedAt == null && (x.ExpiresAt == null || x.ExpiresAt > now))
            .OrderByDescending(x => x.StartedAt).Select(x => (Guid?)x.Id).FirstOrDefaultAsync(ct);
        var active = activeId is { } id ? await LoadLocked(db, id, viewer, ct) : null;
        if (active is { SubmittedAt: null } && (active.ExpiresAt == null || active.ExpiresAt > DateTimeOffset.UtcNow))
        {
            var existing = await Snapshot(db, active, ct);
            await transaction.CommitAsync(ct);
            return Results.Created($"/api/attempts/{active.Id}", existing);
        }

        var minutes = request.Mode == "simulation" ? version.SuggestedMinutes : request.TimeLimitMinutes;
        var attempt = new Attempt
        {
            Id = Guid.NewGuid(), UserId = viewer, TestVersionId = version.Id, TestVersion = version,
            Mode = request.Mode, TargetCorrect = request.TargetCorrect, StartedAt = now,
            ExpiresAt = minutes is { } value ? now.AddMinutes(value) : null,
        };
        db.Attempts.Add(attempt);
        await db.SaveChangesAsync(ct);
        var snapshot = await Snapshot(db, attempt, ct);
        await transaction.CommitAsync(ct);
        return Results.Created($"/api/attempts/{attempt.Id}", snapshot);
    }

    private static Task<IResult> Read(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            await FinalizeIfExpired(db, attempt, ct);
            return Results.Ok(await Snapshot(db, attempt, ct));
        }, ct);

    private static Task<IResult> Save(Guid attemptId, SaveAnswerRequest request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            if (request.ClientMutationId == Guid.Empty || request.BaseRevision < 0 || request.BaseRevision > attempt.Revision ||
                request.Answer is not ("A" or "B" or "C" or "D") ||
                !attempt.TestVersion.Questions.Any(x => x.Id == request.QuestionId && x.Options.Any(option => option.Label == request.Answer)))
                return Error(400, "invalid_answer", "Đáp án hoặc phiên bản không hợp lệ.");

            var previous = await db.AnswerMutations.FindAsync([attemptId, request.ClientMutationId], ct);
            if (previous is not null)
                return previous.QuestionId == request.QuestionId && previous.Answer == request.Answer && previous.BaseRevision == request.BaseRevision
                    ? Results.Ok(new AnswerReceipt(previous.ClientMutationId, previous.Revision, previous.SavedAt))
                    : Conflict(attempt, "mutation_key_reused", "Mã lưu đã được dùng cho một thay đổi khác.");

            if (await FinalizeIfExpired(db, attempt, ct))
                return Conflict(attempt, "attempt_expired", "Bài đã hết giờ.");
            if (attempt.SubmittedAt != null)
                return attempt.ExpiresAt is { } deadline && attempt.SubmittedAt == deadline
                    ? Conflict(attempt, "attempt_expired", "Bài đã hết giờ.")
                    : Conflict(attempt, "attempt_locked", "Bài đã nộp.");

            var answer = await db.AttemptAnswers.FindAsync([attemptId, request.QuestionId], ct);
            if (answer != null && answer.Revision > request.BaseRevision && answer.Answer != request.Answer)
                return Conflict(attempt, "answer_conflict", "Câu này đã được sửa ở phiên khác.", new(answer.QuestionId, answer.Answer));

            if (answer?.Answer != request.Answer)
            {
                attempt.Revision++;
                if (answer == null) db.AttemptAnswers.Add(new(attemptId, request.QuestionId, request.Answer, attempt.Revision));
                else db.Entry(answer).CurrentValues.SetValues(answer with { Answer = request.Answer, Revision = attempt.Revision });
            }

            var receipt = new AnswerMutation(attemptId, request.ClientMutationId, request.QuestionId, request.Answer,
                request.BaseRevision, attempt.Revision, DatabaseNow());
            db.AnswerMutations.Add(receipt);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new AnswerReceipt(receipt.ClientMutationId, receipt.Revision, receipt.SavedAt));
        }, ct);

    private static Task<IResult> Submit(Guid attemptId, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        if (!Guid.TryParse(context.Request.Headers["Idempotency-Key"], out var key) || key == Guid.Empty)
            return Task.FromResult(Error(400, "invalid_idempotency_key", "Cần mã xác nhận nộp bài hợp lệ."));
        if (context.Request.ContentLength is > 0 || context.Request.Headers.ContainsKey("Transfer-Encoding"))
            return Task.FromResult(Error(400, "unexpected_submit_body", "Yêu cầu nộp bài không nhận dữ liệu bổ sung."));
        return WithAttempt(db, attemptId, context.User, async attempt =>
        {
            var now = DatabaseNow();
            var result = await db.AttemptResults.FindAsync([attemptId], ct)
                ?? await Grade(db, attempt, attempt.ExpiresAt is { } deadline && deadline <= now ? deadline : now, key, ct);
            return Results.Ok(ToResult(attempt, result));
        }, ct);
    }

    private static Task<IResult> ReadResult(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            await FinalizeIfExpired(db, attempt, ct);
            var result = await db.AttemptResults.FindAsync([attempt.Id], ct);
            return result is null ? Error(409, "attempt_in_progress", "Bài chưa được nộp.") : Results.Ok(ToResult(attempt, result));
        }, ct);

    private static Task<IResult> ReadMistakes(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            await FinalizeIfExpired(db, attempt, ct);
            if (attempt.SubmittedAt == null) return Error(409, "attempt_in_progress", "Bài chưa được nộp.");
            var answers = await Answers(db, attempt.Id, ct);
            var saved = await db.LearnerWords.Where(x => x.UserId == attempt.UserId && x.Exam == attempt.TestVersion.PracticeTest.Exam)
                .Select(x => x.Lemma).ToHashSetAsync(ct);
            var mistakes = new List<Mistake>();
            foreach (var question in attempt.TestVersion.Questions.OrderBy(x => x.Position))
            {
                var selected = answers.GetValueOrDefault(question.Id);
                if (selected == question.CorrectLabel) continue;
                var lemma = question.VocabularyLemma is { } candidate && PartFiveGlossary.Entries.ContainsKey(candidate) ? candidate : null;
                mistakes.Add(new(question.Id, question.Position, question.Prompt, selected, question.CorrectLabel,
                    question.Explanation, question.Options.SingleOrDefault(x => x.Label == selected)?.Text,
                    question.Options.Single(x => x.Label == question.CorrectLabel).Text, lemma, lemma is not null && saved.Contains(lemma)));
            }
            return Results.Ok(mistakes.ToArray());
        }, ct);

    private static async Task<IResult> WithAttempt(CatalogDbContext db, Guid id, ClaimsPrincipal user,
        Func<Attempt, Task<IResult>> action, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var attempt = await LoadLocked(db, id, Viewer(user), ct);
        if (attempt is null) return Error(404, "attempt_not_found", "Không tìm thấy bài làm.");
        var response = await action(attempt);
        await transaction.CommitAsync(ct);
        return response;
    }

    private static async Task<Attempt?> LoadLocked(CatalogDbContext db, Guid id, Guid userId, CancellationToken ct)
    {
        var rows = await db.Attempts.FromSqlInterpolated(
            $"""SELECT * FROM practice_attempts WHERE "Id" = {id} AND "UserId" = {userId} FOR UPDATE""").ToListAsync(ct);
        var attempt = rows.SingleOrDefault();
        if (attempt != null)
            await db.Entry(attempt).Reference(x => x.TestVersion).Query().Include(x => x.PracticeTest)
                .Include(x => x.Questions).ThenInclude(x => x.Options).LoadAsync(ct);
        return attempt;
    }

    private static async Task<bool> FinalizeIfExpired(CatalogDbContext db, Attempt attempt, CancellationToken ct)
    {
        if (attempt.SubmittedAt != null || attempt.ExpiresAt is not { } deadline || deadline > DateTimeOffset.UtcNow) return false;
        await Grade(db, attempt, deadline, null, ct);
        return true;
    }

    private static async Task<ScoredAttempt> Grade(CatalogDbContext db, Attempt attempt, DateTimeOffset submittedAt, Guid? key, CancellationToken ct)
    {
        var answers = await Answers(db, attempt.Id, ct);
        var questions = attempt.TestVersion.Questions;
        var correct = questions.Count(x => answers.GetValueOrDefault(x.Id) == x.CorrectLabel);
        var xp = answers.Count == 0 ? 0 : correct >= attempt.TargetCorrect ? 50 : 20;
        if (xp > 0)
        {
            var inserted = await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO practice_rewards ("UserId", "TestVersionId", "AttemptId", "Xp")
                VALUES ({attempt.UserId}, {attempt.TestVersionId}, {attempt.Id}, {xp})
                ON CONFLICT ("UserId", "TestVersionId") DO NOTHING
                """, ct);
            if (inserted == 0) xp = 0;
        }
        attempt.SubmittedAt = submittedAt;
        var result = new ScoredAttempt(attempt.Id, correct, questions.Count, xp, submittedAt, key);
        db.AttemptResults.Add(result);
        await db.SaveChangesAsync(ct);
        return result;
    }

    private static Task<Dictionary<Guid, string>> Answers(CatalogDbContext db, Guid id, CancellationToken ct) =>
        db.AttemptAnswers.Where(x => x.AttemptId == id).ToDictionaryAsync(x => x.QuestionId, x => x.Answer, ct);

    private static async Task<AttemptSnapshot> Snapshot(CatalogDbContext db, Attempt attempt, CancellationToken ct)
    {
        var answers = await Answers(db, attempt.Id, ct);
        var questions = attempt.TestVersion.Questions.OrderBy(x => x.Position).Select(x => new AttemptQuestion(
            x.Id, x.Position, x.Prompt, x.Options.OrderBy(option => option.Label)
                .Select(option => new QuestionOption(option.Label, option.Label, option.Text)).ToArray())).ToArray();
        return new(attempt.Id, attempt.SubmittedAt == null ? "in_progress" : "submitted", attempt.Revision, attempt.TargetCorrect,
            attempt.StartedAt, attempt.ExpiresAt, DateTimeOffset.UtcNow, attempt.Mode, Summary(attempt), questions,
            answers.Select(entry => new SavedAnswer(entry.Key, entry.Value)).ToArray());
    }

    private static PracticeTestSummary Summary(Attempt attempt)
    {
        var test = attempt.TestVersion.PracticeTest;
        return new(test.Id, test.Title, test.Exam, test.Part, attempt.TestVersion.Questions.Count,
            attempt.TestVersion.SuggestedMinutes, attempt.SubmittedAt == null ? "in_progress" : "completed", null);
    }

    private static AttemptResult ToResult(Attempt attempt, ScoredAttempt result) => new(attempt.Id, "submitted",
        result.CorrectCount, result.TotalCount, attempt.TargetCorrect, result.CorrectCount >= attempt.TargetCorrect,
        result.AwardedXp, result.SubmittedAt, Summary(attempt));

    private static IResult Error(int status, string code, string message) =>
        Results.Json(new { code, message }, statusCode: status);

    private static IResult Conflict(Attempt attempt, string code, string message, SavedAnswer? answer = null) =>
        Results.Conflict(new AnswerConflict(code, message, attempt.Revision, answer));

    private static DateTimeOffset DatabaseNow()
    {
        var now = DateTimeOffset.UtcNow;
        return now.AddTicks(-(now.Ticks % 10));
    }
}
