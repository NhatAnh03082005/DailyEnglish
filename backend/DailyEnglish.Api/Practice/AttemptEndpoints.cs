using System.Security.Claims;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Modules.Etl;
using DailyEnglish.Api.Modules.Lumi;
using DailyEnglish.Api.Rewards;
using DailyEnglish.Api.Vocabulary;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Practice;

internal static class AttemptEndpoints
{
    private const int ToeicListeningMinutes = 50;
    private const int ToeicReadingMinutes = 70;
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
        writes.MapPost("/{attemptId:guid}/complete-listening", CompleteListening).WithName("completeAttemptListening")
            .Produces<AttemptSnapshot>();
        writes.MapPost("/{attemptId:guid}/submit", Submit).WithName("submitAttempt").Produces<AttemptResult>();
        routes.MapGet("/{attemptId:guid}/result", ReadResult).WithName("getAttemptResult").Produces<AttemptResult>();
        routes.MapGet("/{attemptId:guid}/mistakes", ReadMistakes).WithName("listAttemptMistakes").Produces<Mistake[]>();
        routes.MapGet("/{attemptId:guid}/review", ReadReview).WithName("getAttemptReview").Produces<AttemptReview>();
        writes.MapPost("/{attemptId:guid}/retry-mistakes", RetryMistakes).WithName("retryAttemptMistakes").Produces<AttemptSnapshot>(201);
        routes.MapGet("/{attemptId:guid}/transcripts", ReadTranscripts).WithName("listListeningTranscripts").Produces<ListeningTranscript[]>();
        routes.MapGet("/{attemptId:guid}/media/{clipId:guid}/{kind}", ReadMedia)
            .WithName("getListeningMedia")
            .Produces(200, contentType: "audio/mpeg", additionalContentTypes: ["image/png", "image/jpeg", "image/webp"])
            .Produces(206, contentType: "audio/mpeg", additionalContentTypes: ["image/png", "image/jpeg", "image/webp"]);
    }

    internal static Guid Viewer(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    internal static async Task ExpireCatalogAttempts(CatalogDbContext db, ClaimsPrincipal user, string exam, int part,
        string? track, string? skill, CancellationToken ct, string? selectionKey = null)
    {
        var viewer = Viewer(user);
        var now = DateTimeOffset.UtcNow;
        var expired = await db.Attempts.AsNoTracking()
            .Where(x => x.UserId == viewer && x.SourceAttemptId == null && x.SubmittedAt == null && x.ExpiresAt <= now && x.SelectionKey == selectionKey &&
                x.TestVersion.PracticeTest.Exam == exam && x.TestVersion.PracticeTest.Part == part &&
                x.TestVersion.PracticeTest.Track == track && x.TestVersion.PracticeTest.Skill == skill)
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
            request.TimeLimitMinutes is < 1 or > 120)
            return Error(400, "invalid_setup", "Kiểm tra chế độ và thời lượng.");
        if ((request.Target is null) == (request.TargetCorrect is null) || request.TargetCorrect < 1)
            return Error(400, "invalid_target", "Chọn một mục tiêu theo điểm, band hoặc số câu đúng.");

        var viewer = Viewer(user);
        var lockKey = $"practice:{viewer}:{request.TestId}";
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0))", ct);
        var now = DatabaseNow();
        var version = await db.AvailablePracticeVersions
            .Include(x => x.PracticeTest).Include(x => x.Questions).ThenInclude(x => x.Options)
            .Include(x => x.Passages).Include(x => x.ListeningClips).AsSplitQuery()
            .Where(x => x.PracticeTestId == request.TestId &&
                (x.PracticeTest.Exam == "toeic" || (x.PracticeTest.Exam == "ielts" &&
                    (x.PracticeTest.Track != null || x.PracticeTest.Skill == "listening"))))
            .OrderByDescending(x => x.Number).FirstOrDefaultAsync(ct);
        if (version == null) return Error(404, "test_not_found", "Đề luyện này không khả dụng.");
        var test = version.PracticeTest;
        var selection = request.Selection;
        if ((selection is not null && (test.Part != 0 || !selection.IsValid(test.Exam) ||
            selection.Scope == "part" && version.EtlContentHash is null)) ||
            (selection is null && test.Exam == "toeic" && test.Part == 0))
            return Error(400, "invalid_selection", "Phạm vi luyện không phù hợp với đề.");
        var selectionKey = selection?.Key();
        var activeId = await db.Attempts.Where(x => x.UserId == viewer && x.TestVersion.PracticeTestId == request.TestId &&
                x.SourceAttemptId == null && x.SelectionKey == selectionKey && x.SubmittedAt == null && (x.ExpiresAt == null || x.ExpiresAt > now))
            .OrderByDescending(x => x.StartedAt).Select(x => (Guid?)x.Id).FirstOrDefaultAsync(ct);
        var active = activeId is { } id ? await LoadLocked(db, id, viewer, ct) : null;
        if (active is { SubmittedAt: null } && (active.ExpiresAt == null || active.ExpiresAt > DateTimeOffset.UtcNow))
        {
            var existing = await Snapshot(db, active, ct);
            await transaction.CommitAsync(ct);
            return Results.Created($"/api/attempts/{active.Id}", existing);
        }

        var selected = selection?.Select(version).Questions;
        var count = selected?.Length ?? version.Questions.Count;
        if (count == 0)
            return Error(400, "selection_unavailable", "Đề hiện chưa đủ nhóm câu phù hợp. Hãy chọn phạm vi hoặc số câu khác.");
        if (request.TargetCorrect > count)
            return Error(400, "invalid_target", "Mục tiêu vượt quá số câu của đề.");
        var scoring = PracticeScoring.For(test.Exam, test.Part, test.Track, test.Skill, count, selection);
        if (request.Target is { } target && (scoring is null || !scoring.Accepts(target)))
            return Error(400, "invalid_target", "Mục tiêu không hợp lệ với thang điểm của đề.");

        var minutes = selection?.Scope == "full" ? null :
            request.Mode == "simulation" ? selection?.Minutes(version, count) ?? version.SuggestedMinutes : request.TimeLimitMinutes;
        var attempt = new Attempt
        {
            Id = Guid.NewGuid(), UserId = viewer, TestVersionId = version.Id, TestVersion = version,
            SelectionKey = selectionKey, QuestionIds = selected?.Select(question => question.Id).ToArray(),
            Mode = request.Mode, TargetCorrect = request.TargetCorrect, StartedAt = now,
            TargetValue = request.Target?.Value, ScoreVersion = scoring?.Version,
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
            var questions = Questions(attempt);
            var question = questions.SingleOrDefault(x => x.Id == request.QuestionId);
            var group = IeltsChoiceGroup.Find(attempt, questions).FirstOrDefault(x => x.Questions.Any(q => q.Id == request.QuestionId));
            var isGroupAnswer = group?.Id == request.QuestionId && IeltsChoiceGroup.IsEncoded(request.Answer);
            var validated = isGroupAnswer ? group!.Validate(request.Answer!) :
                question is null ? null : AnswerRules.Validate(question, request.Answer, allowClear: attempt.TestVersion.PracticeTest.Exam == "ielts");
            if (request.ClientMutationId == Guid.Empty || request.BaseRevision < 0 || request.BaseRevision > attempt.Revision ||
                validated is null)
                return Error(400, "invalid_answer", "Đáp án hoặc phiên bản không hợp lệ.");

            var previous = await db.AnswerMutations.FindAsync([attemptId, request.ClientMutationId], ct);
            if (previous is not null)
                return previous.QuestionId == request.QuestionId && previous.Answer == validated && previous.BaseRevision == request.BaseRevision
                    ? Results.Ok(new AnswerReceipt(previous.ClientMutationId, previous.Revision, previous.SavedAt))
                    : Conflict(attempt, "mutation_key_reused", "Mã lưu đã được dùng cho một thay đổi khác.");

            if (await FinalizeIfExpired(db, attempt, ct))
                return Conflict(attempt, "attempt_expired", "Bài đã hết giờ.");
            if (attempt.SubmittedAt != null)
                return attempt.ExpiresAt is { } deadline && attempt.SubmittedAt == deadline
                    ? Conflict(attempt, "attempt_expired", "Bài đã hết giờ.")
                    : Conflict(attempt, "attempt_locked", "Bài đã nộp.");
            if (question!.Part is >= 1 and <= 4 && UsesToeicPhases(attempt))
            {
                if (attempt.ListeningCompletedAt != null)
                    return Conflict(attempt, "listening_completed", "Phần Listening đã hoàn thành.");
                if (DatabaseNow() >= ToeicListeningDeadline(attempt))
                    return Conflict(attempt, "listening_expired", "Phần Listening đã hết giờ.");
            }

            var answer = await db.AttemptAnswers.FindAsync([attemptId, request.QuestionId], ct);
            if (group is not null)
            {
                var ids = group.Questions.Select(q => q.Id).ToArray();
                var rows = await db.AttemptAnswers.Where(x => x.AttemptId == attemptId && ids.Contains(x.QuestionId)).ToArrayAsync(ct);
                var stored = rows.ToDictionary(x => x.QuestionId, x => x.Answer);
                var storedGroup = IeltsChoiceGroup.Encode(group.Selected(stored));
                if (isGroupAnswer && rows.Any(x => x.Revision > request.BaseRevision) && storedGroup != validated)
                    return Conflict(attempt, "answer_conflict", "Nhóm đáp án đã được sửa ở phiên khác.", new(group.Id, storedGroup));
                if (!isGroupAnswer && IeltsChoiceGroup.IsEncoded(stored.GetValueOrDefault(group.Id)))
                    return Conflict(attempt, "answer_conflict", "Nhóm đáp án đã được lưu chung. Hãy chọn lại trong nhóm.", new(group.Id, storedGroup));
            }
            if (!isGroupAnswer && answer != null && answer.Revision > request.BaseRevision && answer.Answer != validated)
                return Conflict(attempt, "answer_conflict", "Câu này đã được sửa ở phiên khác.", new(answer.QuestionId, answer.Answer));

            if (answer?.Answer != validated)
            {
                attempt.Revision++;
                if (answer == null) db.AttemptAnswers.Add(new(attemptId, request.QuestionId, validated, attempt.Revision));
                else db.Entry(answer).CurrentValues.SetValues(answer with { Answer = validated, Revision = attempt.Revision });
            }

            var receipt = new AnswerMutation(attemptId, request.ClientMutationId, request.QuestionId, validated,
                request.BaseRevision, attempt.Revision, DatabaseNow());
            db.AnswerMutations.Add(receipt);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new AnswerReceipt(receipt.ClientMutationId, receipt.Revision, receipt.SavedAt));
        }, ct);

    private static Task<IResult> CompleteListening(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            if (!UsesToeicPhases(attempt))
                return Error(400, "invalid_phase", "Chỉ bài TOEIC toàn bài mới có bước chuyển phần thi.");

            await FinalizeIfExpired(db, attempt, ct);
            if (attempt.SubmittedAt == null && attempt.ListeningCompletedAt == null)
            {
                var completedAt = DatabaseNow();
                attempt.ListeningCompletedAt = completedAt;
                attempt.ExpiresAt = completedAt.AddMinutes(ToeicReadingMinutes);
                await db.SaveChangesAsync(ct);
            }
            return Results.Ok(await Snapshot(db, attempt, ct));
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
            return Results.Ok(await ToResult(db, attempt, result, ct));
        }, ct);
    }

    private static Task<IResult> ReadResult(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            await FinalizeIfExpired(db, attempt, ct);
            var result = await db.AttemptResults.FindAsync([attempt.Id], ct);
            return result is null ? Error(409, "attempt_in_progress", "Bài chưa được nộp.") : Results.Ok(await ToResult(db, attempt, result, ct));
        }, ct);

    private static Task<IResult> ReadMistakes(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        ReviewAttempt(attemptId, user, db, true, ct);

    private static Task<IResult> ReadReview(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        ReviewAttempt(attemptId, user, db, false, ct);

    private static Task<IResult> ReviewAttempt(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, bool mistakesOnly, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            await FinalizeIfExpired(db, attempt, ct);
            if (attempt.SubmittedAt == null) return Error(409, "attempt_in_progress", "Bài chưa được nộp.");
            var questions = Questions(attempt);
            var groups = IeltsChoiceGroup.Find(attempt, questions);
            var groupByQuestion = groups.SelectMany(group => group.Questions.Select(q => (q.Id, group)))
                .ToDictionary(x => x.Id, x => x.group);
            var answers = await Answers(db, attempt.Id, ct);
            IeltsChoiceGroup.Expand(groups, answers);
            var saved = await db.LearnerWords.Where(x => x.UserId == attempt.UserId && x.Exam == attempt.TestVersion.PracticeTest.Exam)
                .Select(x => x.Lemma).ToHashSetAsync(ct);
            var review = new List<Mistake>();
            foreach (var (question, index) in questions.Select((question, index) => (question, index)))
            {
                var group = groupByQuestion.GetValueOrDefault(question.Id);
                var selected = answers.GetValueOrDefault(question.Id);
                var isCorrect = AnswerRules.IsCorrect(question, selected);
                if (mistakesOnly && isCorrect) continue;
                var lemma = !isCorrect && question.VocabularyLemma is { } candidate && PartFiveGlossary.Entries.ContainsKey(candidate) ? candidate : null;
                var typed = AnswerRules.IsCompletion(question.QuestionType);
                var correct = typed ? string.Join(" / ", question.AcceptedAnswers!) : question.CorrectLabel!;
                var selectedText = typed ? selected : question.Options.SingleOrDefault(x => x.Label == selected)?.Text;
                review.Add(new(question.Id, QuestionOrder(attempt, question, index), group?.Prompt ?? question.Prompt,
                    string.IsNullOrEmpty(selected) ? null : selected, correct,
                    question.Explanation, selectedText, typed ? correct : question.Options.Single(x => x.Label == correct).Text, lemma,
                    lemma is not null && saved.Contains(lemma), ReadingPassage.From(question.Passage), isCorrect,
                    (group?.Options ?? question.Options.OrderBy(x => x.Label).ToArray())
                        .Select(x => new QuestionOption(x.Label, x.Label, x.Text)).ToArray(),
                    question.ListeningClip is { HasImage: true } image ? image.Id : null,
                    question.Part, question.SourceGroup, question.SourceDirections));
            }
            if (mistakesOnly) return Results.Ok(review.ToArray());
            var now = DateTimeOffset.UtcNow;
            var activeRetry = await db.Attempts.Where(x => x.SourceAttemptId == attempt.Id && x.SubmittedAt == null &&
                    (x.ExpiresAt == null || x.ExpiresAt > now))
                .Select(x => (Guid?)x.Id).FirstOrDefaultAsync(ct);
            return Results.Ok(new AttemptReview(review.ToArray(), review.Count(x => !x.IsCorrect), activeRetry));
        }, ct);

    private static Task<IResult> RetryMistakes(Guid attemptId, RetryMistakesRequest request, ClaimsPrincipal user,
        CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async source =>
        {
            if (!await db.AvailablePracticeVersions.AnyAsync(version => version.Id == source.TestVersionId, ct))
                return Error(404, "test_not_found", "Đề luyện này không khả dụng.");
            await FinalizeIfExpired(db, source, ct);
            if (source.SubmittedAt == null) return Error(409, "attempt_in_progress", "Bài chưa được nộp.");
            if (request.TargetCorrect < 1 || request.TimeLimitMinutes is < 1 or > 120)
                return Error(400, "invalid_setup", "Kiểm tra thời lượng và số câu mục tiêu.");
            // The source row lock serializes starts for this particular set of mistakes.
            var now = DatabaseNow();
            var activeId = await db.Attempts.Where(x => x.SourceAttemptId == source.Id && x.SubmittedAt == null)
                .OrderByDescending(x => x.StartedAt).Select(x => (Guid?)x.Id).FirstOrDefaultAsync(ct);
            if (activeId is { } id && await LoadLocked(db, id, source.UserId, ct) is { SubmittedAt: null } active &&
                !await FinalizeIfExpired(db, active, ct))
                return Results.Created($"/api/attempts/{id}", await Snapshot(db, active, ct));

            var questions = Questions(source);
            var answers = await Answers(db, source.Id, ct);
            IeltsChoiceGroup.Expand(IeltsChoiceGroup.Find(source, questions), answers);
            var questionIds = questions.Where(x => !AnswerRules.IsCorrect(x, answers.GetValueOrDefault(x.Id)))
                .Select(x => x.Id).ToArray();
            if (questionIds.Length == 0) return Error(409, "no_mistakes", "Bài này không có câu sai hoặc bỏ trống.");
            if (request.TargetCorrect > questionIds.Length)
                return Error(400, "invalid_target", "Mục tiêu vượt quá số câu cần luyện lại.");
            var attempt = new Attempt
            {
                Id = Guid.NewGuid(), UserId = source.UserId, TestVersionId = source.TestVersionId, TestVersion = source.TestVersion,
                SourceAttemptId = source.Id, SelectionKey = source.SelectionKey, QuestionIds = questionIds,
                Mode = "practice", StartedAt = now, TargetCorrect = request.TargetCorrect,
                ExpiresAt = request.TimeLimitMinutes is { } minutes ? now.AddMinutes(minutes) : null,
            };
            db.Attempts.Add(attempt);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/attempts/{attempt.Id}", await Snapshot(db, attempt, ct));
        }, ct);

    private static Task<IResult> ReadTranscripts(Guid attemptId, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithAttempt(db, attemptId, user, async attempt =>
        {
            await FinalizeIfExpired(db, attempt, ct);
            if (attempt.SubmittedAt == null) return Error(409, "attempt_in_progress", "Transcript mở sau khi nộp bài.");

            if (attempt.TestVersion.PracticeTest is { Exam: "ielts", Skill: not "listening" })
                return Results.Ok(Array.Empty<ListeningTranscript>());

            var clips = Questions(attempt).Select((question, index) => new { question.ListeningClip, Order = QuestionOrder(attempt, question, index) })
                .Where(question => question.ListeningClip is not null).GroupBy(question => question.ListeningClip!)
                .Select(group =>
                {
                    var clip = group.Key;
                    var automatic = clip.Transcript.Length == 0 ? clip.AutomaticTranscript : null;
                    return new ListeningTranscript(clip.Id, clip.HasImage,
                        group.Select(question => question.Order).ToArray(), automatic ?? clip.Transcript,
                        automatic is not null, clip.Title);
                });
            return Results.Ok(clips.ToArray());
        }, ct);

    private static async Task<IResult> ReadMedia(Guid attemptId, Guid clipId, string kind, ClaimsPrincipal user,
        CatalogDbContext db, EtlMediaStorage media, CancellationToken ct)
    {
        if (kind is not ("audio" or "image")) return Results.NotFound();
        var viewer = Viewer(user);
        var fullTestKey = new PracticeSelection("full").Key();
        var latestListeningStart = DatabaseNow().AddMinutes(-ToeicListeningMinutes);
        var versionId = await db.Attempts.AsNoTracking().Where(attempt =>
            attempt.Id == attemptId && attempt.UserId == viewer &&
            (attempt.ListeningCompletedAt == null || attempt.SubmittedAt != null) &&
            (kind != "audio" || attempt.SelectionKey != fullTestKey || attempt.SubmittedAt != null || attempt.StartedAt > latestListeningStart) &&
            ((kind == "audio" && attempt.SelectionKey == fullTestKey && attempt.SourceAttemptId == null &&
                attempt.TestVersion.FullListeningClipId == clipId) ||
            attempt.TestVersion.Questions.Any(question => question.ListeningClipId == clipId &&
                (kind == "audio" || question.ListeningClip!.HasImage) &&
                (attempt.QuestionIds == null || attempt.QuestionIds.Contains(question.Id)))))
            .Select(attempt => (Guid?)attempt.TestVersionId).SingleOrDefaultAsync(ct);
        if (versionId is null) return Results.NotFound();
        var contentType = kind == "audio" ? "audio/mpeg" : "image/png";
        var imported = await db.Set<EtlPublishedMedia>().FindAsync([versionId.Value, clipId, kind], ct);
        if (imported is not null)
        {
            if (kind == "image")
                contentType = Path.GetExtension(imported.ObjectKey) switch
                {
                    ".jpg" => "image/jpeg",
                    ".webp" => "image/webp",
                    _ => "image/png",
                };
            return await media.Serve(imported.ObjectKey, imported.Sha256, imported.Size, contentType, ct);
        }

        var extension = kind == "audio" ? "mp3" : "png";
        var file = Path.Combine(ListeningSeed.AssetDirectory, $"{clipId:D}.{extension}");
        return File.Exists(file)
            ? Results.File(file, contentType, enableRangeProcessing: true)
            : Results.NotFound();
    }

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
                .Include(x => x.Questions).ThenInclude(x => x.Options)
                .Include(x => x.Passages).Include(x => x.ListeningClips).AsSplitQuery().LoadAsync(ct);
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
        var questions = Questions(attempt);
        var groups = IeltsChoiceGroup.Find(attempt, questions);
        foreach (var group in groups)
        {
            if (IeltsChoiceGroup.IsEncoded(answers.GetValueOrDefault(group.Id))) continue;
            var choices = group.Selected(answers);
            if (choices.Length == 0) continue;
            // Freeze the migrated selection only when an open attempt is first graded.
            var packed = IeltsChoiceGroup.Encode(choices);
            var anchor = await db.AttemptAnswers.FindAsync([attempt.Id, group.Id], ct);
            if (anchor is null) db.AttemptAnswers.Add(new(attempt.Id, group.Id, packed, attempt.Revision));
            else db.Entry(anchor).CurrentValues.SetValues(anchor with { Answer = packed });
            answers[group.Id] = packed;
        }
        IeltsChoiceGroup.Expand(groups, answers);
        var test = attempt.TestVersion.PracticeTest;
        var listeningTotal = 0;
        var listeningCorrect = 0;
        var readingCorrect = 0;
        var answered = 0;
        var correctedQuestions = new List<Guid>();
        foreach (var question in questions)
        {
            var answer = answers.GetValueOrDefault(question.Id);
            if (!string.IsNullOrEmpty(answer)) answered++;
            var correctAnswer = AnswerRules.IsCorrect(question, answer);
            if (correctAnswer && attempt.SourceAttemptId is not null) correctedQuestions.Add(question.Id);
            var listening = test.Exam == "toeic" ? (question.Part ?? test.Part) is >= 1 and <= 4 : test.Skill == "listening";
            if (listening)
            {
                listeningTotal++;
                if (correctAnswer) listeningCorrect++;
            }
            else if (correctAnswer) readingCorrect++;
        }
        var readingTotal = questions.Length - listeningTotal;
        var correct = listeningCorrect + readingCorrect;
        var scoring = PracticeScoring.ByVersion(attempt.ScoreVersion);
        var listeningScore = scoring?.ListeningScore(listeningCorrect);
        var readingScore = scoring?.ReadingScore(readingCorrect);
        var readingBand = scoring?.ReadingBand(readingTotal, readingCorrect);
        var listeningBand = scoring?.ListeningBand(listeningTotal, listeningCorrect);
        if (scoring is null && attempt.SourceAttemptId is null && attempt.SelectionKey is null && test.Exam == "ielts")
        {
            readingBand = IeltsReadingBands.Estimate(test.Track, readingTotal, readingCorrect);
            if (test.Skill == "listening") listeningBand = IeltsListeningBands.Estimate(listeningTotal, listeningCorrect);
        }
        var toeicTotal = listeningScore + readingScore;
        decimal? converted = scoring?.Target.Kind switch
        {
            "toeic-total" => toeicTotal,
            "toeic-listening" => listeningScore,
            "toeic-reading" => readingScore,
            "ielts-band" => listeningBand ?? readingBand,
            _ => null,
        };
        var targetMet = answered > 0 && (attempt.TargetValue is { } value ? converted >= value : correct >= attempt.TargetCorrect);
        var (xp, eligibility) = await PracticeXp.Award(db, attempt, answered, correct, questions.Length, targetMet, converted,
            correctedQuestions, submittedAt, ct);
        attempt.SubmittedAt = submittedAt;
        var result = new ScoredAttempt(attempt.Id, correct, questions.Length, xp, submittedAt, key, readingBand, listeningBand,
            targetMet, listeningCorrect, listeningTotal, listeningScore, readingCorrect, readingTotal, readingScore, toeicTotal, eligibility);
        db.AttemptResults.Add(result);
        await db.SaveChangesAsync(ct);
        if (xp > 0) await LumiProgression.RefreshLocked(db, attempt.UserId, ct);
        return result;
    }

    private static Task<Dictionary<Guid, string>> Answers(CatalogDbContext db, Guid id, CancellationToken ct) =>
        db.AttemptAnswers.Where(x => x.AttemptId == id).ToDictionaryAsync(x => x.QuestionId, x => x.Answer, ct);

    private static bool UsesToeicPhases(Attempt attempt) => attempt.SourceAttemptId is null &&
        attempt.TestVersion.PracticeTest.Exam == "toeic" && PracticeSelection.Read(attempt.SelectionKey)?.Scope == "full";

    // Listening expiry locks that section. The attempt expiry starts when Reading starts.
    private static DateTimeOffset ToeicListeningDeadline(Attempt attempt) => attempt.StartedAt.AddMinutes(ToeicListeningMinutes);

    private static async Task<AttemptSnapshot> Snapshot(CatalogDbContext db, Attempt attempt, CancellationToken ct)
    {
        var answers = await Answers(db, attempt.Id, ct);
        var test = attempt.TestVersion.PracticeTest;
        var phase = UsesToeicPhases(attempt) ? attempt.ListeningCompletedAt == null ? "listening" : "reading" : null;
        var selected = Questions(attempt);
        var groups = IeltsChoiceGroup.Find(attempt, selected).SelectMany(group => group.Questions.Select(q => (q.Id, group)))
            .ToDictionary(x => x.Id, x => x.group);
        var questions = selected.Select((x, index) =>
        {
            var group = groups.GetValueOrDefault(x.Id);
            return new AttemptQuestion(x.Id, QuestionOrder(attempt, x, index), group?.Prompt ?? x.Prompt,
                (group?.Options ?? x.Options.OrderBy(option => option.Label).ToArray())
                .Select(option => new QuestionOption(option.Label, option.Label,
                    test.Exam == "toeic" && (x.Part ?? test.Part) is 1 or 2 ? "" : option.Text)).ToArray(),
            ReadingPassage.From(x.Passage), x.ListeningClip is { } clip ? new ListeningClip(clip.Id, clip.HasImage, clip.Title) : null,
                x.QuestionType, x.MaxWords, x.Part, group is null ? null : new ChoiceGroup(group.Id, group.Questions.Length),
                x.SourceGroup, x.SourceDirections);
        }).ToArray();
        var expiresAt = phase == "listening" && attempt.SubmittedAt == null ? ToeicListeningDeadline(attempt) : attempt.ExpiresAt;
        return new(attempt.Id, attempt.SubmittedAt == null ? "in_progress" : "submitted", attempt.Revision, attempt.TargetCorrect,
            attempt.StartedAt, expiresAt, DateTimeOffset.UtcNow, attempt.Mode, Summary(attempt), questions,
            answers.Select(entry => new SavedAnswer(entry.Key, entry.Value)).ToArray(),
            Target(attempt), PracticeScoring.ByVersion(attempt.ScoreVersion)?.Reference(), attempt.SourceAttemptId,
            phase == "listening" ? attempt.TestVersion.FullListeningClipId : null, phase);
    }

    private static int QuestionOrder(Attempt attempt, PracticeQuestion question, int index) =>
        attempt.SourceAttemptId is not null && attempt.TestVersion.PracticeTest.Exam == "ielts" ? question.Position : index + 1;

    private static PracticeTestSummary Summary(Attempt attempt)
    {
        var test = attempt.TestVersion.PracticeTest;
        var selection = PracticeSelection.Read(attempt.SelectionKey);
        var count = attempt.QuestionIds?.Length ?? attempt.TestVersion.Questions.Count;
        return new(test.Id, attempt.TestVersion.PublishedTitle ?? test.Title, test.Exam,
            selection?.Scope == "part" ? selection.Part!.Value : test.Part, count,
            selection?.Minutes(attempt.TestVersion, count) ?? attempt.TestVersion.SuggestedMinutes,
            attempt.SubmittedAt == null ? "in_progress" : "completed", null,
            Source: EtlSources.Attribution(test.Slug), Track: test.Track, Skill: test.Skill, Selection: selection);
    }

    private static PracticeQuestion[] Questions(Attempt attempt)
    {
        var questions = attempt.TestVersion.Questions;
        if (attempt.QuestionIds is null) return questions.OrderBy(question => question.Position).ToArray();
        var byId = questions.ToDictionary(question => question.Id);
        return attempt.QuestionIds.Select(id => byId[id]).ToArray();
    }

    private static async Task<AttemptResult> ToResult(CatalogDbContext db, Attempt attempt, ScoredAttempt result, CancellationToken ct)
    {
        var rewards = XpLedger.Lines(await XpLedger.ForActivity(db, attempt.UserId, XpLedger.Practice, attempt.Id).ToArrayAsync(ct));
        return new(attempt.Id, "submitted", result.CorrectCount, result.TotalCount, attempt.TargetCorrect,
            result.TargetMet ?? result.CorrectCount >= attempt.TargetCorrect, result.AwardedXp, result.SubmittedAt, Summary(attempt),
            rewards, result.XpEligibility, result.ReadingBand, result.ListeningBand, Target(attempt),
            PracticeScoring.ByVersion(attempt.ScoreVersion)?.Reference(),
            result.ListeningTotal > 0 ? new(result.ListeningCorrect!.Value, result.ListeningTotal.Value, result.ListeningScore) : null,
            result.ReadingTotal > 0 ? new(result.ReadingCorrect!.Value, result.ReadingTotal.Value, result.ReadingScore) : null,
            result.ToeicTotalScore, attempt.SourceAttemptId);
    }

    private static ScoreTarget? Target(Attempt attempt) => attempt.TargetValue is { } value
        ? new(PracticeScoring.ByVersion(attempt.ScoreVersion)!.Target.Kind, value) : null;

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
