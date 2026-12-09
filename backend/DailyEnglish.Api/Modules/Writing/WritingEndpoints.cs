using System.Security.Claims;
using System.Text.Json;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Writing;

internal static class WritingEndpoints
{
    public static void MapWriting(this WebApplication app)
    {
        var group = app.MapGroup("/api/writing").WithTags("IELTS Writing").RequireAuthorization();
        group.MapGet("/prompts", List).WithName("listWritingPrompts").Produces<WritingPromptSummary[]>();
        group.MapGet("/attempts/{id:guid}", Read).WithName("getWritingAttempt").Produces<WritingSnapshot>();
        var writes = group.MapGroup("").AddEndpointFilter(async (invocation, next) =>
        {
            var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
                ?? (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
            return origin is not null && invocation.HttpContext.Request.Headers.Origin == origin
                ? await next(invocation) : Problem(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
        });
        writes.MapPost("/attempts", Start).WithName("startWritingAttempt").Produces<WritingSnapshot>(201);
        writes.MapPost("/attempts/{id:guid}/draft", Save).WithName("saveWritingDraft").Produces<WritingSnapshot>()
            .Produces<WritingConflict>(409)
            .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(96 * 1024));
        writes.MapPost("/attempts/{id:guid}/submit", Submit).WithName("submitWritingAttempt").Produces<WritingSnapshot>()
            .Produces<WritingConflict>(409);
    }

    private static async Task<IResult> List(string? track, int? task, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (track is not (null or "academic" or "general") || task is not (null or 1 or 2))
            return Problem(400, "invalid_filter", "Chọn Academic hoặc General Training và Task 1 hoặc Task 2.");
        var viewer = AttemptEndpoints.Viewer(user);
        var prompts = await db.Set<WritingPrompt>().AsNoTracking()
            .Where(prompt => (track == null || prompt.Track == track) && (task == null || prompt.Task == task))
            .OrderBy(prompt => prompt.Task).ThenBy(prompt => prompt.Track).ThenBy(prompt => prompt.Title)
            .Select(prompt => new
            {
                Prompt = prompt,
                Active = db.Set<WritingAttempt>().Where(attempt => attempt.UserId == viewer && attempt.PromptId == prompt.Id &&
                    attempt.SubmittedAt == null).Select(attempt => (Guid?)attempt.Id).FirstOrDefault(),
                Latest = db.Set<WritingAttempt>().Where(attempt => attempt.UserId == viewer && attempt.PromptId == prompt.Id &&
                        attempt.SubmittedAt != null).OrderByDescending(attempt => attempt.SubmittedAt)
                    .Select(attempt => (Guid?)attempt.Id).FirstOrDefault(),
            }).ToListAsync(ct);
        return Results.Ok(prompts.Select(item => new WritingPromptSummary(item.Prompt.Id, item.Prompt.Track, item.Prompt.Task,
            item.Prompt.Title, item.Prompt.MinimumWords, item.Prompt.SuggestedMinutes, item.Active, item.Latest)).ToArray());
    }

    private static async Task<IResult> Start(StartWriting request, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        var prompt = await db.Set<WritingPrompt>().FindAsync([request.PromptId], ct);
        if (prompt is null) return Missing();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var key = $"writing:{viewer}:{prompt.Id}";
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({key}, 0))", ct);
        var attempt = await db.Set<WritingAttempt>()
            .SingleOrDefaultAsync(item => item.UserId == viewer && item.PromptId == prompt.Id && item.SubmittedAt == null, ct);
        if (attempt is null)
        {
            attempt = new WritingAttempt { Id = Guid.NewGuid(), UserId = viewer, Prompt = prompt, UpdatedAt = Now() };
            db.Add(attempt);
            await db.SaveChangesAsync(ct);
        }
        await transaction.CommitAsync(ct);
        return Results.Created($"/api/writing/attempts/{attempt.Id}", Snapshot(attempt));
    }

    private static async Task<IResult> Read(Guid id, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        var attempt = await db.Set<WritingAttempt>().AsNoTracking().Include(item => item.Prompt)
            .SingleOrDefaultAsync(item => item.Id == id && item.UserId == viewer, ct);
        return attempt is null ? Missing() : Results.Ok(Snapshot(attempt));
    }

    private static Task<IResult> Save(Guid id, SaveWriting input, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct)
    {
        if (input.Essay is null || input.Essay.Length > WritingScorer.MaxLength || input.Revision < 0 ||
            input.Essay.Any(character => char.IsControl(character) && character is not ('\r' or '\n' or '\t')))
            return Task.FromResult(Problem(400, "invalid_essay", $"Giới hạn bài viết là {WritingScorer.MaxLength} ký tự."));
        var essay = input.Essay.Replace("\r\n", "\n").Replace('\r', '\n');
        return WithLockedAttempt(id, user, db, ct, attempt =>
        {
            if (attempt.SubmittedAt != null) return Conflict(attempt, "submitted", "Bài này đã nộp.");
            if (essay == attempt.Essay) return Results.Ok(Snapshot(attempt));
            if (input.Revision != attempt.Revision) return Conflict(attempt, "revision_conflict", "Có bản mới từ một phiên khác.");
            attempt.Essay = essay;
            attempt.Revision++;
            attempt.UpdatedAt = Now();
            return Results.Ok(Snapshot(attempt));
        });
    }

    private static Task<IResult> Submit(Guid id, SubmitWriting input, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        WithLockedAttempt(id, user, db, ct, attempt =>
        {
            if (attempt.SubmittedAt != null) return Results.Ok(Snapshot(attempt));
            if (input.Revision != attempt.Revision) return Conflict(attempt, "revision_conflict", "Hãy đồng bộ bản mới trước khi nộp.");
            if (WritingScorer.CountWords(attempt.Essay) == 0) return Problem(400, "empty_essay", "Hãy viết bài trước khi nộp.");
            attempt.Feedback = JsonSerializer.Serialize(WritingScorer.Evaluate(attempt.Prompt, attempt.Essay), JsonSerializerOptions.Web);
            attempt.SubmittedAt = Now();
            return Results.Ok(Snapshot(attempt));
        });

    private static async Task<IResult> WithLockedAttempt(Guid id, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct,
        Func<WritingAttempt, IResult> apply)
    {
        var viewer = AttemptEndpoints.Viewer(user);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var rows = await db.Set<WritingAttempt>().FromSqlInterpolated(
            $"""SELECT * FROM writing_attempts WHERE "Id" = {id} AND "UserId" = {viewer} FOR UPDATE""").ToListAsync(ct);
        var attempt = rows.SingleOrDefault();
        if (attempt is null) return Missing();
        await db.Entry(attempt).Reference(item => item.Prompt).LoadAsync(ct);
        var result = apply(attempt);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return result;
    }

    private static WritingSnapshot Snapshot(WritingAttempt attempt)
    {
        var prompt = attempt.Prompt;
        var content = WritingPromptContent.Read(prompt);
        var detail = new WritingTaskDetail(prompt.Id, prompt.Track, prompt.Task, prompt.Title, prompt.MinimumWords,
            prompt.SuggestedMinutes, content.Scenario, content.Instructions, content.Table);
        var feedback = attempt.Feedback is { } json ? JsonSerializer.Deserialize<WritingFeedback>(json, JsonSerializerOptions.Web) : null;
        return new(attempt.Id, detail, attempt.Essay, attempt.Revision, attempt.UpdatedAt, attempt.SubmittedAt, feedback);
    }

    private static IResult Conflict(WritingAttempt attempt, string code, string message) =>
        Results.Conflict(new WritingConflict(code, message, Snapshot(attempt)));
    private static IResult Missing() => Problem(404, "writing_not_found", "Không tìm thấy đề hoặc bài viết.");
    private static IResult Problem(int status, string code, string message) =>
        Results.Json(new WritingProblem(code, message), statusCode: status);
    private static DateTimeOffset Now() => DateTimeOffset.FromUnixTimeMilliseconds(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
}
