using System.Security.Cryptography;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Etl;

internal static class EtlEndpoints
{
    private const int MaxAttempts = 3;

    public static void MapEtl(this WebApplication app)
    {
        var admin = app.MapGroup("/api/admin/etl/jobs").WithTags("ETL Admin")
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        admin.MapGet("", async (CatalogDbContext db, CancellationToken ct) => await db.Set<EtlJob>()
            .AsNoTracking().OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Select(x => new { x.Id, x.Fixture, x.Status, x.Attempts, x.CreatedAt, x.Error, x.ContentHash })
            .Take(100).ToArrayAsync(ct));
        admin.MapGet("/{id:guid}", Detail);
        admin.MapGet("/{id:guid}/media/{assetId}", PreviewMedia).ExcludeFromDescription();
        var changes = admin.MapGroup("").AddEndpointFilter(async (call, next) =>
        {
            var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
                ?? (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
            return origin is not null && call.HttpContext.Request.Headers.Origin == origin
                ? await next(call) : Results.StatusCode(403);
        });
        changes.MapPost("", Enqueue);
        changes.MapPost("/{id:guid}/replay", Replay);
        changes.MapPost("/{id:guid}/retry", Retry);
        changes.MapPost("/{id:guid}/approve", (Guid id, HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            EtlReview.Apply(id, "approve", null, AdminId(context), db, media, ct));
        changes.MapPost("/{id:guid}/reject", (Guid id, ReviewRequest request, HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            request.Reason?.Trim() is { Length: >= 1 and <= 500 } reason
                ? EtlReview.Apply(id, "reject", reason, AdminId(context), db, media, ct)
                : Task.FromResult<IResult>(Results.BadRequest(new { code = "invalid_reason" })));
        changes.MapPost("/{id:guid}/publish", (Guid id, HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            EtlReview.Apply(id, "publish", null, AdminId(context), db, media, ct));

        var workerKey = app.Configuration["Etl:WorkerKey"];
        var worker = app.MapGroup("/api/internal/etl").ExcludeFromDescription().AddEndpointFilter(async (call, next) =>
        {
            var supplied = call.HttpContext.Request.Headers["X-Etl-Worker-Key"].ToString();
            if (string.IsNullOrWhiteSpace(workerKey) ||
                !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(workerKey), Encoding.UTF8.GetBytes(supplied)))
                return Results.StatusCode(401);
            return await next(call);
        });
        worker.MapPost("/claim", Claim);
        worker.MapPost("/{id:guid}/complete", Complete).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(1024 * 1024));
    }

    private static async Task<IResult> Enqueue(EnqueueEtl input, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        if (EtlSources.ForJob(input.Fixture) is null && EtlSources.Staging(input.Fixture) is null) return Results.BadRequest();
        return await Queue(input.Fixture!, null, context, db, ct);
    }

    private static async Task<IResult> Replay(Guid id, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        var source = await db.Set<EtlJob>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (source is null) return Results.NotFound();
        if (EtlSources.Staging(source.Fixture) is null ||
            !await db.Set<EtlImportedSnapshot>().AnyAsync(x => x.JobId == id, ct))
            return Results.Conflict(new { code = "snapshot_unavailable", message = "Job này chưa có snapshot v2 để phân tích lại." });
        return await Queue(source.Fixture, id, context, db, ct);
    }

    private static async Task<IResult> Retry(Guid id, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        var source = await db.Set<EtlJob>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (source is null) return Results.NotFound();
        if (source.Status != "failed" || EtlSources.Staging(source.Fixture) is not { IsConnector: true })
            return Results.Conflict(new { code = "retry_unavailable", message = "Chỉ có thể thử lại job connector đã thất bại." });
        return await Queue(source.Fixture, source.ReplayOfJobId, context, db, ct);
    }

    private static async Task<IResult> Queue(string fixture, Guid? replayOfJobId, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        if (!context.RequestServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment() &&
            fixture != EtlSources.WikibooksJob && EtlSources.Staging(fixture)?.Host is null)
            return Results.BadRequest(new { code = "fixture_disabled", message = "Môi trường này chỉ nhận nguồn đã được cấp quyền." });

        var now = DateTimeOffset.UtcNow;
        var job = new EtlJob { Id = Guid.NewGuid(), CreatedBy = AdminId(context),
            Fixture = fixture, ReplayOfJobId = replayOfJobId, CreatedAt = now, AvailableAt = now };
        db.Add(job);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/api/admin/etl/jobs/{job.Id}", new { job.Id, job.Status, job.ReplayOfJobId });
    }

    private static async Task<IResult> Detail(Guid id, CatalogDbContext db, CancellationToken ct)
    {
        var job = await db.Set<EtlJob>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (job is null) return Results.NotFound();
        var draft = job.ContentHash is { } hash ? await db.Set<EtlDraft>().FindAsync([hash], ct) : null;
        var publication = job.Status == "published" && draft?.SchemaVersion == 1
            ? await EtlReview.ReadPublication(job.ContentHash!, db, ct) : null;
        var payload = draft?.SchemaVersion == 1 ? JsonSerializer.Deserialize<EtlPayload>(draft.Payload, JsonSerializerOptions.Web) : null;
        var imported = await db.Set<EtlImportedSnapshot>().FindAsync([id], ct);
        var stagedTests = draft?.SchemaVersion == 2 ? await db.Set<EtlStagedTest>().AsNoTracking()
            .Where(x => x.ContentHash == draft.ContentHash).OrderBy(x => x.SourceTestId)
            .ToArrayAsync(ct) : null;
        var publicationItems = stagedTests is not null && EtlDraftV2Rules.Read(draft!.Payload) is { } v2 &&
            EtlSources.Staging(job.Fixture) is { } source
            ? await EtlPublishV2.Preview(v2, source, stagedTests, job.Status == "published", db, ct) : null;
        object? detail = draft?.SchemaVersion == 2 ? JsonSerializer.Deserialize<JsonElement>(draft.Payload) :
            payload is null ? null : payload with { SourceSnapshot = null };
        var slug = EtlSources.Slug(payload?.SourceId);
        return Results.Ok(new { job.Id, job.Fixture, job.Status, job.Attempts, job.CreatedAt, job.Error,
            job.ReviewedBy, job.ReviewedAt, job.RejectionReason, job.PublishedBy, Publication = publication,
            job.ContentHash, job.ReplayOfJobId, Draft = detail, PublicationItems = publicationItems,
            StagedTests = stagedTests?.Select(x => new { x.SourceTestId, x.PublishedVersionId }),
            CanRetry = job.Status == "failed" && EtlSources.Staging(job.Fixture) is { IsConnector: true },
            Source = slug is null ? null : EtlSources.Attribution(slug), SourceSnapshot = imported?.Reference() ?? payload?.SourceSnapshot,
            Import = imported is null ? null : new { imported.SourceUrl, imported.ParserVersion, imported.ImportedAt } });
    }

    private static async Task<IResult> PreviewMedia(Guid id, string assetId, CatalogDbContext db,
        EtlMediaStorage media, CancellationToken ct)
    {
        if (assetId.Length > 80) return Results.NotFound();
        var json = await (from job in db.Set<EtlJob>()
                          join draft in db.Set<EtlDraft>() on job.ContentHash equals draft.ContentHash
                          where job.Id == id && draft.SchemaVersion == 2
                          select draft.Payload).SingleOrDefaultAsync(ct);
        var asset = json is null ? null : EtlDraftV2Rules.Read(json)?.Assets?.SingleOrDefault(x => x.Id == assetId);
        return asset is null ? Results.NotFound() : await media.Serve(asset.ObjectKey!, asset.Sha256!, asset.Size, asset.ContentType!, ct);
    }

    private static async Task<IResult> Claim(CatalogDbContext db, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Set<EtlJob>().Where(x => x.Status == "running" && x.LeaseUntil <= now && x.Attempts >= MaxAttempts)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "failed").SetProperty(x => x.Error, "Worker lease expired."), ct);
        var rows = await db.Set<EtlJob>().FromSqlInterpolated($"""
            SELECT * FROM etl_jobs
            WHERE ("Status" = 'queued' AND "AvailableAt" <= {now})
               OR ("Status" = 'running' AND "LeaseUntil" <= {now} AND "Attempts" < {MaxAttempts})
            ORDER BY "CreatedAt", "Id" LIMIT 1 FOR UPDATE SKIP LOCKED
            """).ToListAsync(ct);
        var job = rows.SingleOrDefault();
        if (job is null)
        {
            await tx.CommitAsync(ct);
            return Results.NoContent();
        }
        job.Status = "running";
        job.Attempts++;
        job.LeaseToken = Guid.NewGuid();
        job.LeaseUntil = now.AddSeconds(90);
        var replaySnapshot = job.ReplayOfJobId is { } sourceId
            ? (await db.Set<EtlImportedSnapshot>().FindAsync([sourceId], ct))?.Reference() : null;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { job.Id, job.Fixture, job.LeaseToken, job.LeaseUntil, ReplaySnapshot = replaySnapshot });
    }

    private static async Task<IResult> Complete(Guid id, CompleteEtl input, CatalogDbContext db, CancellationToken ct)
    {
        if ((input.Draft is null) == string.IsNullOrWhiteSpace(input.Error) || input.Error?.Length > 500)
            return Results.BadRequest();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var rows = await db.Set<EtlJob>().FromSqlInterpolated(
            $"""SELECT * FROM etl_jobs WHERE "Id" = {id} FOR UPDATE""").ToListAsync(ct);
        var job = rows.SingleOrDefault();
        if (job is null) return Results.NotFound();
        if (job.LeaseToken != input.LeaseToken) return Results.Conflict();
        if (job.Status is "staged" or "failed" or "approved" or "rejected" or "published") return Results.NoContent();
        var now = DateTimeOffset.UtcNow;
        if (job.Status != "running" || job.LeaseUntil <= now) return Results.Conflict();
        if (input.Draft is { } draft)
        {
            var (staged, validationError) = await ValidateDraft(draft, input.Import, job, db, ct);
            if (staged is null)
            {
                job.Status = "failed";
                job.Error = validationError ?? "Draft failed contract validation.";
            }
            else
            {
                var (hash, json, sourceId, schemaVersion, testIds) = staged;
                await db.Database.ExecuteSqlInterpolatedAsync($"""
                    INSERT INTO etl_staging ("ContentHash", "SourceId", "Payload", "CreatedAt", "SchemaVersion")
                    VALUES ({hash}, {sourceId}, CAST({json} AS jsonb), {now}, {schemaVersion})
                    ON CONFLICT ("ContentHash") DO NOTHING
                    """, ct);
                if (schemaVersion == 2)
                {
                    var metadata = input.Import!;
                    var snapshot = metadata.Snapshot!;
                    db.Add(new EtlImportedSnapshot(job.Id, metadata.SourceUrl!, metadata.ParserVersion!,
                        snapshot.Sha256!, snapshot.ObjectKey!, snapshot.Size, now));
                    foreach (var testId in testIds)
                        await db.Database.ExecuteSqlInterpolatedAsync($"""
                            INSERT INTO etl_staged_tests ("ContentHash", "SourceTestId")
                            VALUES ({hash}, {testId}) ON CONFLICT DO NOTHING
                            """, ct);
                }
                job.ContentHash = hash;
                job.Status = "staged";
                job.Error = null;
            }
        }
        else
        {
            job.Error = input.Error;
            job.Status = input.Retryable && job.Attempts < MaxAttempts ? "queued" : "failed";
            job.AvailableAt = now.AddSeconds(job.Attempts * 3);
            if (job.Status == "queued") job.LeaseToken = null;
        }
        job.LeaseUntil = null;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Results.NoContent();
    }

    private static async Task<(ValidatedDraft? Draft, string? Error)> ValidateDraft(
        JsonElement draft, EtlImportV2? import, EtlJob job,
        CatalogDbContext db, CancellationToken ct)
    {
        try
        {
            var source = EtlSources.Staging(job.Fixture);
            if (source is null)
            {
                var v1 = draft.Deserialize<EtlPayload>(JsonSerializerOptions.Web);
                if (import is not null || v1 is null || v1.SourceId != EtlSources.ForJob(job.Fixture) || !EtlPayloadRules.Valid(v1)) return default;
                var (hash, json) = EtlPayloadRules.Serialize(v1);
                return (new(hash, json, v1.SourceId!, 1, []), null);
            }
            var v2 = EtlDraftV2Rules.Read(draft);
            if (v2 is null || !EtlDraftV2Rules.ValidImport(import, source))
                return (null, "Thiếu hoặc sai thông tin nguồn, phiên bản parser hay snapshot.");
            if (EtlDraftV2Rules.ValidationError(v2, source) is { } error) return (null, error);
            if (job.ReplayOfJobId is { } sourceId)
            {
                var original = await db.Set<EtlImportedSnapshot>().FindAsync([sourceId], ct);
                if (original is null || original.Reference() != import!.Snapshot || original.SourceUrl != import.SourceUrl)
                    return (null, "Snapshot không khớp với job gốc.");
            }
            var (v2Hash, v2Json) = EtlDraftV2Rules.Serialize(v2);
            return (new(v2Hash, v2Json, v2.SourceId!, 2,
                v2.Tests!.Select(x => x.SourceTestId!).Order(StringComparer.Ordinal).ToArray()), null);
        }
        catch (JsonException)
        {
            return default;
        }
    }

    private sealed record ValidatedDraft(string Hash, string Json, string SourceId, int SchemaVersion, string[] TestIds);

    private static Guid AdminId(HttpContext context) => Guid.Parse(context.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
