using System.Text.RegularExpressions;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Etl;

internal static partial class Study4Crawl
{
    public const string BatchJob = "study4-crawl-batch";
    public const string TestJob = "study4-crawl-test";
    private const int MaxAttempts = 3;
    private const string Origin = "https://study4.com";
    private static readonly int[] QuestionCounts = [6, 25, 39, 30, 30, 16, 54];
    private static readonly int[] OldFormatQuestionCounts = [10, 30, 30, 30, 40, 12, 48];

    public static bool IsFullTest(EtlTestV2 test) => test.Exam == "toeic" && test.Skill == "listening-reading" &&
        test.Sections is { Length: 7 } sections && sections.Select(section =>
            section.Groups!.Sum(group => group.Questions!.Length)).SequenceEqual(
                test.SourceTestId?.StartsWith("old-format-", StringComparison.Ordinal) == true ? OldFormatQuestionCounts : QuestionCounts);

    private static readonly Dictionary<string, string> Collections = new(StringComparer.Ordinal)
    {
        ["lr-1"] = "TOEIC LR Collection 1 Test ",
        ["lr-2"] = "TOEIC LR Collection 2 Test ",
        ["lr-3"] = "TOEIC LR Collection 3 Test ",
        ["lr-4"] = "TOEIC LR Collection 4 Test ",
        ["sample"] = "Sample TOEIC Test ",
        ["sample-old"] = "Old Format Sample TOEIC Test ",
    };

    public static string? CollectionUrl(string? key) => key is not null && Collections.TryGetValue(key, out var term)
        ? CollectionUrlForTerm(term) : null;

    public static IQueryable<EtlJob> CollectionTests(CatalogDbContext db, string? collectionUrl) =>
        db.Set<EtlJob>().Where(test => test.Fixture == TestJob &&
            db.Set<EtlJob>().Any(batch => batch.Id == test.Study4BatchId && batch.Fixture == BatchJob &&
                batch.SourceUrl == collectionUrl));

    public static async Task<IResult> QueueMissingFullAudio(Guid admin, CatalogDbContext db, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(79842019)", ct);
        var sources = await db.Set<EtlJob>().FromSqlInterpolated($"""
            SELECT DISTINCT ON (original."SourceUrl") original.*
            FROM etl_jobs original
            JOIN etl_staging draft ON draft."ContentHash" = original."ContentHash"
            WHERE original."Fixture" = {TestJob} AND original."SourceUrl" IS NOT NULL
              AND original."ReplayOfJobId" IS NULL AND original."Status" IN ('staged', 'approved', 'published')
              AND draft."Payload"->'tests'->0->>'fullListeningAudioId' IS NULL
              AND NOT EXISTS (
                SELECT 1 FROM etl_jobs current_job
                LEFT JOIN etl_staging current_draft ON current_draft."ContentHash" = current_job."ContentHash"
                WHERE current_job."Fixture" = {TestJob} AND current_job."SourceUrl" = original."SourceUrl"
                  AND (current_job."Status" IN ('queued', 'collecting', 'running') OR
                    (current_job."Status" IN ('staged', 'approved', 'published') AND
                        current_draft."Payload"->'tests'->0->>'fullListeningAudioId' IS NOT NULL)))
            ORDER BY original."SourceUrl", original."CreatedAt" DESC, original."Id" DESC
            """).AsNoTracking().ToArrayAsync(ct);
        var jobs = sources.Select(source => new EtlJob
        {
            Id = Guid.NewGuid(), Fixture = TestJob, CreatedBy = admin, CreatedAt = now, AvailableAt = now,
            SourceUrl = source.SourceUrl, Study4BatchId = source.Study4BatchId,
        }).ToArray();
        db.AddRange(jobs);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(new { Jobs = jobs.Zip(sources, (job, original) =>
            new { job.Id, job.SourceUrl, OriginalId = original.Id, OriginalStatus = original.Status }) });
    }

    public static void MapCollector(RouteGroupBuilder worker)
    {
        worker.MapPost("/study4/claim", Claim);
        worker.MapPost("/study4/{id:guid}/capture", Finish).WithMetadata(
            new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(16 * 1024));
    }

    private static async Task<IResult> Claim(CatalogDbContext db, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Set<EtlJob>().Where(job => job.Status == "collecting" && job.LeaseUntil <= now && job.Attempts >= MaxAttempts)
            .ExecuteUpdateAsync(update => update.SetProperty(job => job.Status, "failed")
                .SetProperty(job => job.Error, "Phiên lấy đề trên laptop đã hết thời gian."), ct);
        var rows = await db.Set<EtlJob>().FromSqlInterpolated($"""
            SELECT * FROM etl_jobs
            WHERE ("Fixture" = {BatchJob} OR ("Fixture" = {TestJob} AND "Study4CaptureId" IS NULL AND "ReplayOfJobId" IS NULL))
              AND (("Status" = 'queued' AND "AvailableAt" <= {now})
                OR ("Status" = 'collecting' AND "LeaseUntil" <= {now} AND "Attempts" < {MaxAttempts}))
            ORDER BY "CreatedAt", "Id" LIMIT 1 FOR UPDATE SKIP LOCKED
            """).ToListAsync(ct);
        var next = rows.SingleOrDefault();
        if (next is null)
        {
            await transaction.CommitAsync(ct);
            return Results.NoContent();
        }
        next.Status = "collecting";
        next.Attempts++;
        next.Error = null;
        next.LeaseToken = Guid.NewGuid();
        next.LeaseUntil = now.AddMinutes(6);
        var titlePrefix = next.Fixture == BatchJob
            ? Collections.Values.Single(term => CollectionUrlForTerm(term) == next.SourceUrl) : null;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(new { next.Id, next.Fixture, next.SourceUrl, next.LeaseToken, TitlePrefix = titlePrefix });
    }

    private static string CollectionUrlForTerm(string term) =>
        $"{Origin}/tests/toeic/?term={Uri.EscapeDataString(term.TrimEnd())}";

    private static async Task<IResult> Finish(Guid id, CaptureResult input, CatalogDbContext db, CancellationToken ct)
    {
        if (input.Error?.Length > 500 || input.Urls?.Length > 30) return Results.BadRequest();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var rows = await db.Set<EtlJob>().FromSqlInterpolated(
            $"""SELECT * FROM etl_jobs WHERE "Id" = {id} FOR UPDATE""").ToListAsync(ct);
        var job = rows.SingleOrDefault();
        var now = DateTimeOffset.UtcNow;
        if (job is null) return Results.NotFound();
        if (job.Fixture is not (BatchJob or TestJob) || job.LeaseToken != input.LeaseToken ||
            job.Status != "collecting" || job.LeaseUntil < now) return Results.Conflict();

        if (input.LoginRequired || !string.IsNullOrWhiteSpace(input.Error))
        {
            if (input.Urls is not null) return Results.BadRequest();
            job.Status = input.LoginRequired ? "queued" : "failed";
            job.Error = input.LoginRequired ? "Cần đăng nhập Study4 trong trình duyệt trên laptop." : input.Error;
            if (input.LoginRequired)
            {
                job.Attempts--;
                job.AvailableAt = now.AddSeconds(12);
            }
        }
        else if (job.Fixture == BatchJob)
        {
            if (input.Urls is not { Length: > 0 }) return Results.BadRequest();
            var term = Collections.Values.Single(value => CollectionUrlForTerm(value) == job.SourceUrl);
            var urls = input.Urls.Select(url => CanonicalTestUrl(url, term)).ToArray();
            if (urls.Any(url => url is null)) return Results.BadRequest();
            var unique = urls.Cast<string>().Distinct(StringComparer.Ordinal).ToArray();
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(79842019)", ct);
            var existing = (await db.Set<EtlJob>().Where(row => row.Fixture == TestJob && row.SourceUrl != null &&
                unique.Contains(row.SourceUrl)).Select(row => row.SourceUrl!).Distinct().ToListAsync(ct)).ToHashSet();
            foreach (var url in unique.Where(url => !existing.Contains(url)))
                db.Add(new EtlJob { Id = Guid.NewGuid(), CreatedBy = job.CreatedBy, Fixture = TestJob, SourceUrl = url,
                    Study4BatchId = job.Id, CreatedAt = now, AvailableAt = now });
            job.Study4DiscoveredCount = unique.Length;
            job.Status = "discovered";
        }
        else
        {
            if (input.Urls is not null) return Results.BadRequest();
            job.Study4CaptureId = input.LeaseToken;
            job.Status = "queued";
            job.Attempts = 0;
            job.AvailableAt = now;
        }

        job.LeaseUntil = null;
        job.LeaseToken = null;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.NoContent();
    }

    private static string? CanonicalTestUrl(string url, string term)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != "https" ||
            uri.Host != "study4.com" || !uri.IsDefaultPort || uri.UserInfo.Length != 0 ||
            uri.Query.Length != 0 || uri.Fragment.Length != 0 || !TestPath().IsMatch(uri.AbsolutePath)) return null;
        var suffix = uri.AbsolutePath.TrimEnd('/').Split('/')[^1];
        var expected = term.ToLowerInvariant().Replace(' ', '-');
        return suffix.StartsWith(expected, StringComparison.Ordinal) ? Origin + uri.AbsolutePath.TrimEnd('/') + "/" : null;
    }

    [GeneratedRegex(@"^/tests/[0-9]{1,12}/(?:toeic-lr-collection-[1-4]-test|(?:old-format-)?sample-toeic-test)-[0-9]{1,3}/?$")]
    private static partial Regex TestPath();

    internal sealed record CaptureResult(Guid LeaseToken, string[]? Urls, string? Error, bool LoginRequired);
}
