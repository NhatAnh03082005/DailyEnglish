using DailyEnglish.Api.Auth;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal sealed class VocabularySet
{
    public Guid Id { get; init; }
    public Guid CreatedBy { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public required string Exam { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = "";
    public int Revision { get; set; }
    public DateTimeOffset? PublishedAt { get; set; }
    public Guid? PublishedBy { get; set; }
    public List<VocabularySetItem> Items { get; } = [];
}

internal sealed record VocabularySetItem(Guid SetId, Guid OccurrenceId, int Position);

internal static class VocabularySetMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<VocabularySet>(set =>
        {
            set.ToTable("vocabulary_sets", table =>
            {
                table.HasCheckConstraint("ck_vocab_set_exam", "\"Exam\" IN ('toeic', 'ielts')");
                table.HasCheckConstraint("ck_vocab_set_revision", "\"Revision\" > 0");
                table.HasCheckConstraint("ck_vocab_set_publication", "(\"PublishedAt\" IS NULL) = (\"PublishedBy\" IS NULL)");
            });
            set.HasKey(x => x.Id);
            set.Property(x => x.Exam).HasMaxLength(8);
            set.Property(x => x.Title).HasMaxLength(120);
            set.Property(x => x.Description).HasMaxLength(400);
            set.HasIndex(x => new { x.Exam, x.PublishedAt, x.Id });
            set.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.CreatedBy).OnDelete(DeleteBehavior.Restrict);
            set.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.PublishedBy).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<VocabularySetItem>(item =>
        {
            item.ToTable("vocabulary_set_items", table =>
                table.HasCheckConstraint("ck_vocab_set_item_position", "\"Position\" BETWEEN 1 AND 50"));
            item.HasKey(x => new { x.SetId, x.OccurrenceId });
            item.HasIndex(x => new { x.SetId, x.Position }).IsUnique();
            item.HasOne<VocabularySet>().WithMany(x => x.Items).HasForeignKey(x => x.SetId);
            item.HasOne<VocabularyOccurrence>().WithMany().HasForeignKey(x => x.OccurrenceId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
