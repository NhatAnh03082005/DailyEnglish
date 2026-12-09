using System.Text.Json;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Vocabulary;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Etl;

internal sealed record ReviewRequest(string? Reason);
internal sealed record PublishedDraft(Guid TestId, Guid VersionId, int VersionNumber, DateTimeOffset? PublishedAt);

internal static class EtlReview
{
    public static async Task<IResult> Apply(Guid id, string action, string? reason, Guid admin, CatalogDbContext db,
        EtlMediaStorage media, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var rows = await db.Set<EtlJob>().FromSqlInterpolated(
            $"""SELECT * FROM etl_jobs WHERE "Id" = {id} FOR UPDATE""").ToListAsync(ct);
        var job = rows.SingleOrDefault();
        if (job is null) return Results.NotFound();
        var now = DateTimeOffset.FromUnixTimeMilliseconds(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
        if (action == "publish")
        {
            if (job.Status is not ("approved" or "published"))
                return InvalidState();
            var draft = await db.Set<EtlDraft>().FindAsync([job.ContentHash!], ct);
            if (draft is null) return InvalidState();
            if (draft.SchemaVersion == 2)
            {
                var result = await EtlPublishV2.Apply(job, draft, admin, now, db, media, ct);
                await transaction.CommitAsync(ct);
                return result;
            }
            var published = await Publish(draft, now, db, ct);
            if (published is null) return InvalidState();
            if (job.Status != "published")
            {
                job.Status = "published";
                job.PublishedBy = admin;
                await db.SaveChangesAsync(ct);
            }
            await transaction.CommitAsync(ct);
            return Results.Ok(published);
        }

        var desired = action == "approve" ? "approved" : "rejected";
        if (job.Status == desired && job.RejectionReason == reason) return Results.NoContent();
        if (job.Status != "staged") return InvalidState();
        job.Status = desired;
        job.ReviewedAt = now;
        job.ReviewedBy = admin;
        job.RejectionReason = reason;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.NoContent();
    }

    private static async Task<PublishedDraft?> Publish(EtlDraft draft, DateTimeOffset now, CatalogDbContext db, CancellationToken ct)
    {
        var sourceLock = $"etl:publish:{draft.SourceId}";
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({sourceLock}, 0))", ct);
        var existing = await ReadPublication(draft.ContentHash, db, ct);
        if (existing is not null) return existing;

        var payload = JsonSerializer.Deserialize<EtlPayload>(draft.Payload, JsonSerializerOptions.Web);
        if (payload is null || !EtlPayloadRules.Valid(payload)) return null;
        var slug = EtlSources.Slug(payload.SourceId);
        if (slug is null) return null;
        var test = await db.PracticeTests.SingleOrDefaultAsync(x => x.Slug == slug, ct);
        if (test is null)
        {
            test = new PracticeTest { Id = Guid.NewGuid(), Slug = slug, Title = payload.Title!,
                Exam = payload.Exam!, Part = payload.Part };
            db.PracticeTests.Add(test);
        }
        var last = await db.PracticeTestVersions.Where(x => x.PracticeTestId == test.Id)
            .Select(x => (int?)x.Number).MaxAsync(ct) ?? 0;
        var version = new PracticeTestVersion
        {
            Id = Guid.NewGuid(), PracticeTestId = test.Id, Number = last + 1, PublishedAt = now, SuggestedMinutes = 5,
            Questions = payload.Questions!.Select((question, i) => new PracticeQuestion
            {
                Id = Guid.NewGuid(), Position = i + 1, Prompt = question.Prompt!, Explanation = question.Explanation!,
                CorrectLabel = Label(question.CorrectIndex),
                Options = question.Options!.Select((option, j) => new PracticeOption { Label = Label(j), Text = option }).ToList(),
            }).ToList(),
        };
        db.PracticeTestVersions.Add(version);
        VocabularyIndex.IndexPublishedVersion(db, version);
        db.Add(new EtlPublication(draft.ContentHash, version.Id));
        await db.SaveChangesAsync(ct);
        return new(test.Id, version.Id, version.Number, version.PublishedAt);
    }

    internal static Task<PublishedDraft?> ReadPublication(string hash, CatalogDbContext db, CancellationToken ct) =>
        (from publication in db.Set<EtlPublication>()
         join version in db.PracticeTestVersions on publication.VersionId equals version.Id
         where publication.ContentHash == hash
         select new PublishedDraft(version.PracticeTestId, version.Id, version.Number, version.PublishedAt)).SingleOrDefaultAsync(ct);

    private static string Label(int index) => ((char)('A' + index)).ToString();
    private static IResult InvalidState() => Results.Conflict(new { code = "invalid_review_state" });
}
