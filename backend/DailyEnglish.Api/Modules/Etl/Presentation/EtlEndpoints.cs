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
        admin.MapGet("", ListJobs);
        admin.MapGet("/review-summary", async (CatalogDbContext db, CancellationToken ct) =>
        {
            var counts = await ReviewableJobs(db).Where(job => job.Status == "staged" || job.Status == "approved")
                .GroupBy(job => job.Status).Select(group => new { Status = group.Key, Count = group.Count() })
                .ToDictionaryAsync(row => row.Status, row => row.Count, ct);
            return Results.Ok(new { PendingReviewCount = counts.GetValueOrDefault("staged"),
                ApprovedCount = counts.GetValueOrDefault("approved") });
        });
        admin.MapGet("/study4-collection", Study4CollectionSummary);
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
        changes.MapPost("/study4-backfill-full-audio", (HttpContext context, CatalogDbContext db, CancellationToken ct) =>
            Study4Crawl.QueueMissingFullAudio(AdminId(context), db, ct));
        changes.MapPost("/approve-all", (HttpContext context, CatalogDbContext db, CancellationToken ct) =>
            EtlReview.ApproveJobs(ReviewableJobs(db), AdminId(context), ct));
        changes.MapPost("/publish-all", (HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            EtlReview.PublishJobs(ReviewableJobs(db), AdminId(context), db, media, ct));
        changes.MapPost("/{id:guid}/replay", Replay);
        changes.MapPost("/{id:guid}/retry", Retry);
        changes.MapPost("/{id:guid}/approve", (Guid id, HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            EtlReview.Apply(id, "approve", null, AdminId(context), db, media, ct));
        changes.MapPost("/{id:guid}/approve-all", (Guid id, HttpContext context, CatalogDbContext db, CancellationToken ct) =>
            EtlReview.ApproveStudy4Collection(id, AdminId(context), db, ct));
        changes.MapPost("/{id:guid}/reject", (Guid id, ReviewRequest request, HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            request.Reason?.Trim() is { Length: >= 1 and <= 500 } reason
                ? EtlReview.Apply(id, "reject", reason, AdminId(context), db, media, ct)
                : Task.FromResult<IResult>(Results.BadRequest(new { code = "invalid_reason" })));
        changes.MapPost("/{id:guid}/publish", (Guid id, HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            EtlReview.Apply(id, "publish", null, AdminId(context), db, media, ct));
        changes.MapPost("/{id:guid}/publish-all", (Guid id, HttpContext context, CatalogDbContext db, EtlMediaStorage media, CancellationToken ct) =>
            EtlReview.PublishStudy4Collection(id, AdminId(context), db, media, ct));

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
        Study4Crawl.MapCollector(worker);
        worker.MapPost("/{id:guid}/complete", Complete).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(1024 * 1024));
    }

    private static IQueryable<EtlJob> ReviewableJobs(CatalogDbContext db) =>
        db.Set<EtlJob>().Where(job => job.Fixture != Study4Crawl.BatchJob &&
            job.Fixture != EtlSources.WikibooksJob && job.ContentHash != null);

    private static async Task<IResult> ListJobs(string? source, CatalogDbContext db, CancellationToken ct)
    {
        var jobs = db.Set<EtlJob>().AsNoTracking().Where(job => job.Fixture != EtlSources.WikibooksJob);
        jobs = source switch
        {
            "study4" => jobs.Where(job => job.Fixture.StartsWith("study4-")),
            "dol" => jobs.Where(job => job.Fixture.StartsWith("dol-")),
            "wikibooks" => jobs.Where(job => job.Fixture == EtlSources.WikibooksJob),
            "dailyenglish" => jobs.Where(job => !job.Fixture.StartsWith("study4-") &&
                !job.Fixture.StartsWith("dol-") && job.Fixture != EtlSources.WikibooksJob),
            _ => jobs,
        };
        return Results.Ok(await jobs.OrderByDescending(job => job.CreatedAt).ThenByDescending(job => job.Id)
            .Select(job => new { job.Id, job.Fixture, job.Status, job.Attempts, job.CreatedAt, job.Error, job.ContentHash,
                RequestedSourceUrl = job.SourceUrl, job.Study4BatchId, job.Study4DiscoveredCount })
            .Take(100).ToArrayAsync(ct));
    }

    private static async Task<IResult> Study4CollectionSummary(string? collection, CatalogDbContext db, CancellationToken ct)
    {
        if (Study4Crawl.CollectionUrl(collection) is not { } url)
            return Results.BadRequest(new { message = "Chọn bộ đề TOEIC Study4." });

        var tests = Study4Crawl.CollectionTests(db, url);
        var summary = await db.Set<EtlJob>().Where(job => job.Fixture == Study4Crawl.BatchJob &&
                job.Status == "discovered" && job.SourceUrl == url)
            .OrderByDescending(job => job.CreatedAt).ThenByDescending(job => job.Id)
            .Select(job => new
            {
                BatchId = (Guid?)job.Id,
                PendingReviewCount = tests.Count(test => test.Status == "staged" && test.ContentHash != null),
                ApprovedCount = tests.Count(test => test.Status == "approved"),
            }).FirstOrDefaultAsync(ct);
        return Results.Ok(summary ?? new { BatchId = (Guid?)null, PendingReviewCount = 0, ApprovedCount = 0 });
    }

    private static async Task<IResult> Enqueue(EnqueueEtl input, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        if (input.Fixture == Study4Crawl.BatchJob)
        {
            if (input.SourceUrl is not null || Study4Crawl.CollectionUrl(input.Collection) is not { } url)
                return Results.BadRequest(new { message = "Chọn bộ đề TOEIC Study4 muốn crawl." });
            return await Queue(Study4Crawl.BatchJob, null, url, context, db, ct);
        }
        if (input.Fixture == Study4Crawl.TestJob || input.Collection is not null) return Results.BadRequest();
        if (input.Fixture != EtlSources.DolCollectionUrlJob && EtlSources.ForJob(input.Fixture) is null &&
            EtlSources.Staging(input.Fixture) is null) return Results.BadRequest();
        var sourceUrl = input.SourceUrl?.Trim();
        if (input.Fixture == EtlSources.DolCollectionUrlJob)
        {
            if (!Uri.TryCreate(sourceUrl, UriKind.Absolute, out var uri) || sourceUrl!.Length > 1000 ||
                uri.Scheme != "https" || uri.Host != EtlSources.DolHost || !uri.IsDefaultPort ||
                uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0 ||
                !System.Text.RegularExpressions.Regex.IsMatch(uri.AbsolutePath, @"^/luyen-thi-ielts/[a-z0-9-]+/?$"))
                return Results.BadRequest(new { message = "Dán URL trang bộ đề IELTS của DOL Tự Học." });
            return await Queue(input.Fixture, null, uri.GetLeftPart(UriPartial.Path).TrimEnd('/'), context, db, ct);
        }
        if (input.Fixture is EtlSources.DolReadingUrlJob or EtlSources.DolListeningUrlJob)
        {
            var listening = input.Fixture == EtlSources.DolListeningUrlJob;
            var message = listening ? "Dán URL đề IELTS Listening toàn bài của DOL Tự Học."
                : "Dán URL một passage hoặc đề IELTS Reading toàn bài của DOL Tự Học.";
            if (EtlSources.Staging(input.Fixture)?.MatchesUrl(sourceUrl) != true)
                return Results.BadRequest(new { message });
            var path = new Uri(sourceUrl!).AbsolutePath;
            if (listening ? !EtlSources.IsDolFullTestPath(path, "listening") : !EtlSources.IsDolReadingPath(path))
                return Results.BadRequest(new { message });
        }
        else if (!string.IsNullOrEmpty(sourceUrl)) return Results.BadRequest();
        return await Queue(input.Fixture!, null, sourceUrl, context, db, ct);
    }

    private static async Task<IResult> Replay(Guid id, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        var source = await db.Set<EtlJob>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (source is null) return Results.NotFound();
        if (EtlSources.Staging(source.Fixture) is null ||
            !await db.Set<EtlImportedSnapshot>().AnyAsync(x => x.JobId == id, ct))
            return Results.Conflict(new { code = "snapshot_unavailable", message = "Job này chưa có snapshot v2 để phân tích lại." });
        return await Queue(source.Fixture, id, source.SourceUrl, context, db, ct);
    }

    private static async Task<IResult> Retry(Guid id, HttpContext context, CatalogDbContext db, CancellationToken ct)
    {
        var source = await db.Set<EtlJob>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (source is null) return Results.NotFound();
        if (!CanRetry(source))
            return Results.Conflict(new { code = "retry_unavailable", message = "Chỉ có thể thử lại job connector đã thất bại." });
        if (source.ReplayOfJobId is null && (source.Fixture == Study4Crawl.TestJob ||
            source.Study4BatchId is not null && source.Fixture is EtlSources.DolReadingUrlJob or EtlSources.DolListeningUrlJob))
        {
            var now = DateTimeOffset.UtcNow;
            var updated = await db.Set<EtlJob>().Where(job => job.Id == id && job.Status == "failed")
                .ExecuteUpdateAsync(update => update.SetProperty(job => job.Status, "queued")
                    .SetProperty(job => job.Attempts, 0).SetProperty(job => job.AvailableAt, now)
                    .SetProperty(job => job.Study4CaptureId, (Guid?)null).SetProperty(job => job.Error, (string?)null)
                    .SetProperty(job => job.LeaseUntil, (DateTimeOffset?)null).SetProperty(job => job.LeaseToken, (Guid?)null), ct);
            return updated == 1 ? Results.Ok(new { id, Status = "queued" }) : Results.Conflict();
        }
        return await Queue(source.Fixture, source.ReplayOfJobId, source.SourceUrl, context, db, ct);
    }

    private static bool CanRetry(EtlJob job) => job.Status == "failed" &&
        (job.Fixture is Study4Crawl.BatchJob or EtlSources.DolCollectionUrlJob || EtlSources.Staging(job.Fixture) is { IsConnector: true });

    private static async Task<IResult> Queue(string fixture, Guid? replayOfJobId, string? sourceUrl, HttpContext context,
        CatalogDbContext db, CancellationToken ct)
    {
        if (fixture == EtlSources.WikibooksJob) return Results.NotFound();
        if (!context.RequestServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment() &&
            fixture is not (Study4Crawl.BatchJob or EtlSources.DolCollectionUrlJob) &&
            EtlSources.Staging(fixture)?.Host is null)
            return Results.BadRequest(new { code = "fixture_disabled", message = "Môi trường này chỉ nhận nguồn đã được cấp quyền." });

        var now = DateTimeOffset.UtcNow;
        var job = new EtlJob { Id = Guid.NewGuid(), CreatedBy = AdminId(context),
            Fixture = fixture, ReplayOfJobId = replayOfJobId, SourceUrl = sourceUrl, CreatedAt = now, AvailableAt = now };
        db.Add(job);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/api/admin/etl/jobs/{job.Id}", new { job.Id, job.Status, job.ReplayOfJobId });
    }

    private static async Task<IResult> Detail(Guid id, CatalogDbContext db, CancellationToken ct)
    {
        var job = await db.Set<EtlJob>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (job is null || job.Fixture == EtlSources.WikibooksJob) return Results.NotFound();
        var collectionTests = job.Status == "discovered"
            ? await (job.Fixture == EtlSources.DolCollectionUrlJob
                ? db.Set<EtlJob>().Where(test => test.Study4BatchId == job.Id)
                : Study4Crawl.CollectionTests(db, job.SourceUrl)).AsNoTracking().OrderBy(test => test.SourceUrl)
                .Select(test => new { test.Id, test.Fixture, test.Status, RequestedSourceUrl = test.SourceUrl, test.Study4BatchId })
                .ToArrayAsync(ct)
            : null;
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
            job.ContentHash, job.ReplayOfJobId, RequestedSourceUrl = job.SourceUrl, Draft = detail, PublicationItems = publicationItems,
            StagedTests = stagedTests?.Select(x => new { x.SourceTestId, x.PublishedVersionId }),
            job.Study4BatchId, job.Study4DiscoveredCount, Study4CollectionTests = collectionTests, CanRetry = CanRetry(job),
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
            WHERE "Fixture" <> {Study4Crawl.BatchJob}
              AND "Fixture" <> {EtlSources.WikibooksJob}
              AND ("Fixture" <> {Study4Crawl.TestJob} OR "Study4CaptureId" IS NOT NULL OR "ReplayOfJobId" IS NOT NULL)
              AND (("Status" = 'queued' AND "AvailableAt" <= {now})
                OR ("Status" = 'running' AND "LeaseUntil" <= {now} AND "Attempts" < {MaxAttempts}))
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
        return Results.Ok(new { job.Id, job.Fixture, job.SourceUrl, job.Study4CaptureId, job.LeaseToken, job.LeaseUntil, ReplaySnapshot = replaySnapshot });
    }

    private static async Task<IResult> Complete(Guid id, CompleteEtl input, CatalogDbContext db, CancellationToken ct)
    {
        var hasOutput = input.Draft is not null || input.DiscoveredUrls is not null;
        if (hasOutput == !string.IsNullOrWhiteSpace(input.Error) || input.Error?.Length > 500 ||
            input.Draft is not null && input.DiscoveredUrls is not null)
            return Results.BadRequest();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var rows = await db.Set<EtlJob>().FromSqlInterpolated(
            $"""SELECT * FROM etl_jobs WHERE "Id" = {id} FOR UPDATE""").ToListAsync(ct);
        var job = rows.SingleOrDefault();
        if (job is null) return Results.NotFound();
        if (job.LeaseToken != input.LeaseToken) return Results.Conflict();
        if (job.Status is "discovered" or "staged" or "failed" or "approved" or "rejected" or "published") return Results.NoContent();
        var now = DateTimeOffset.UtcNow;
        if (job.Status != "running" || job.LeaseUntil <= now) return Results.Conflict();
        if (input.DiscoveredUrls is { } links)
        {
            if (job.Fixture != EtlSources.DolCollectionUrlJob || links.Length is < 1 or > 20 ||
                links.Distinct(StringComparer.Ordinal).Count() != links.Length) return Results.BadRequest();
            var tests = new List<(string Url, string Fixture)>();
            foreach (var link in links)
            {
                var source = EtlSources.Staging(EtlSources.DolListeningUrlJob)!;
                if (!source.MatchesUrl(link)) return Results.BadRequest();
                var path = new Uri(link).AbsolutePath;
                var kind = EtlSources.IsDolFullTestPath(path, "listening") ? EtlSources.DolListeningUrlJob :
                    EtlSources.IsDolFullTestPath(path, "reading") ? EtlSources.DolReadingUrlJob : null;
                if (kind is null) return Results.BadRequest();
                tests.Add((link, kind));
            }
            foreach (var (url, fixture) in tests)
                db.Add(new EtlJob { Id = Guid.NewGuid(), Fixture = fixture, SourceUrl = url, CreatedBy = job.CreatedBy,
                    Study4BatchId = job.Id, CreatedAt = now, AvailableAt = now });
            job.Study4DiscoveredCount = tests.Count;
            job.Status = "discovered";
            job.Error = null;
        }
        else if (input.Draft is { } draft)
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
            if (v2 is null || !EtlDraftV2Rules.ValidImport(import, source) ||
                job.SourceUrl is not null && job.SourceUrl != import?.SourceUrl)
                return (null, "Thiếu hoặc sai thông tin nguồn, phiên bản parser hay snapshot.");
            if (EtlDraftV2Rules.ValidationError(v2, source) is { } error) return (null, error);
            if (job.Fixture == EtlSources.DolListeningUrlJob &&
                v2.Tests!.Any(test => test.Skill != "listening" || test.Sections!.Length != 4 ||
                    test.Sections.Any(section => section.Groups!.Sum(group => group.Questions!.Length) != 10)))
                return (null, "Đề IELTS Listening toàn bài cần đủ bốn section, mỗi section có 10 câu.");
            if (job.Fixture == Study4Crawl.TestJob && !Study4Crawl.IsFullTest(v2.Tests![0]))
                return (null, "Đề TOEIC crawl từ Study4 cần đủ bảy Part và 200 câu đúng cấu trúc.");
            if (job.Fixture == Study4Crawl.TestJob && job.ReplayOfJobId is null && v2.Tests![0].FullListeningAudioId is null)
                return (null, "Thiếu audio Listening toàn bài từ Study4.");
            if (job.ReplayOfJobId is null && source.RequiredExam is { } exam &&
                v2.Tests!.Any(test => test.Exam != exam))
                return (null, $"Nguồn này chỉ nhận đề {exam.ToUpperInvariant()}.");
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
