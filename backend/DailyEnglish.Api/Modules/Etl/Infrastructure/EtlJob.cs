using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Etl;

internal sealed class EtlJob
{
    public Guid Id { get; init; }
    public Guid CreatedBy { get; init; }
    public string Fixture { get; init; } = "";
    public string? SourceUrl { get; init; }
    public string Status { get; set; } = "queued";
    public int Attempts { get; set; }
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset AvailableAt { get; set; }
    public DateTimeOffset? LeaseUntil { get; set; }
    public Guid? LeaseToken { get; set; }
    public string? Error { get; set; }
    public string? ContentHash { get; set; }
    public Guid? ReviewedBy { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
    public string? RejectionReason { get; set; }
    public Guid? PublishedBy { get; set; }
    public Guid? ReplayOfJobId { get; init; }
    public Guid? Study4BatchId { get; init; }
    public Guid? Study4CaptureId { get; set; }
    public int? Study4DiscoveredCount { get; set; }
}

internal sealed record EtlDraft(string ContentHash, string SourceId, string Payload, DateTimeOffset CreatedAt, int SchemaVersion = 1);
internal sealed record EtlPublication(string ContentHash, Guid VersionId);
internal sealed record EtlImportedSnapshot(Guid JobId, string SourceUrl, string ParserVersion, string Sha256,
    string ObjectKey, int Size, DateTimeOffset ImportedAt)
{
    public EtlSourceSnapshot Reference() => new(Sha256, ObjectKey, Size);
}
internal sealed class EtlStagedTest
{
    public string ContentHash { get; init; } = null!;
    public string SourceTestId { get; init; } = null!;
    public Guid? PublishedVersionId { get; set; }
}

internal sealed record EtlPublishedMedia(Guid PracticeTestVersionId, Guid ClipId, string Kind,
    string ObjectKey, string Sha256, int Size);

internal static class EtlMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<EtlJob>(job =>
        {
            job.ToTable("etl_jobs");
            job.HasKey(x => x.Id);
            job.HasIndex(x => new { x.Status, x.AvailableAt });
            job.HasOne<EtlDraft>().WithMany().HasForeignKey(x => x.ContentHash).OnDelete(DeleteBehavior.Restrict);
            job.HasOne<EtlJob>().WithMany().HasForeignKey(x => x.ReplayOfJobId).OnDelete(DeleteBehavior.Restrict);
            job.Property(x => x.RejectionReason).HasMaxLength(500);
            job.Property(x => x.SourceUrl).HasMaxLength(1000);
            job.HasOne<EtlJob>().WithMany().HasForeignKey(x => x.Study4BatchId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<EtlPublication>(publication =>
        {
            publication.ToTable("etl_publications");
            publication.HasKey(x => x.ContentHash);
            publication.HasOne<EtlDraft>().WithOne().HasForeignKey<EtlPublication>(x => x.ContentHash).OnDelete(DeleteBehavior.Restrict);
            publication.HasOne<Catalog.PracticeTestVersion>().WithOne()
                .HasForeignKey<EtlPublication>(x => x.VersionId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<EtlDraft>(draft =>
        {
            draft.ToTable("etl_staging");
            draft.HasKey(x => x.ContentHash);
            draft.Property(x => x.Payload).HasColumnType("jsonb");
            draft.Property(x => x.SchemaVersion).HasDefaultValue(1);
        });
        model.Entity<EtlImportedSnapshot>(snapshot =>
        {
            snapshot.ToTable("etl_imported_snapshots");
            snapshot.HasKey(x => x.JobId);
            snapshot.HasOne<EtlJob>().WithOne().HasForeignKey<EtlImportedSnapshot>(x => x.JobId);
        });
        model.Entity<EtlStagedTest>(test =>
        {
            test.ToTable("etl_staged_tests");
            test.HasKey(x => new { x.ContentHash, x.SourceTestId });
            test.HasOne<EtlDraft>().WithMany().HasForeignKey(x => x.ContentHash).OnDelete(DeleteBehavior.Restrict);
            test.HasOne<Catalog.PracticeTestVersion>().WithMany().HasForeignKey(x => x.PublishedVersionId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<EtlPublishedMedia>(media =>
        {
            media.ToTable("etl_published_media");
            media.HasKey(x => new { x.PracticeTestVersionId, x.ClipId, x.Kind });
            media.HasOne<Catalog.PracticeListeningClip>().WithMany()
                .HasForeignKey(x => new { x.PracticeTestVersionId, x.ClipId }).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
