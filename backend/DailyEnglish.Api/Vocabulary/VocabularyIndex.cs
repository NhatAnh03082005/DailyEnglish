using System.Text.RegularExpressions;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal sealed record VocabularyOccurrence(Guid Id, Guid TestVersionId, string EntryLemma, string Kind,
    Guid? QuestionId, Guid? PassageId, Guid? ClipId, int Segment, string Context, int Frequency)
{
    public VocabularyEntry Entry { get; init; } = null!;
    public PracticeTestVersion TestVersion { get; init; } = null!;
    public string? ContextMeaning { get; init; }
}

internal static partial class VocabularyIndex
{
    [GeneratedRegex(@"(?<=[.!?])\s+(?=[A-Z“""])|[\r\n]+", RegexOptions.CultureInvariant)]
    private static partial Regex SentenceBoundary();

    [GeneratedRegex(@"\p{L}+", RegexOptions.CultureInvariant)]
    internal static partial Regex WordToken();

    public static int IndexPublishedVersion(CatalogDbContext db, PracticeTestVersion version)
    {
        if (version.PublishedAt is null || version.VocabularyIndexedAt is not null) return 0;
        var count = 0;
        foreach (var question in version.Questions)
            count += Add(db, version.Id, "question", [question.Prompt], questionId: question.Id);
        foreach (var passage in version.Passages)
            count += Add(db, version.Id, "passage", passage.Documents, passageId: passage.Id);
        foreach (var clip in version.ListeningClips)
            count += Add(db, version.Id, "transcript", clip.Transcript, clipId: clip.Id);
        version.VocabularyIndexedAt = DateTimeOffset.UtcNow;
        return count;
    }

    private static int Add(CatalogDbContext db, Guid versionId, string kind, IEnumerable<string> blocks,
        Guid? questionId = null, Guid? passageId = null, Guid? clipId = null)
    {
        var count = 0;
        var segments = blocks.SelectMany(block => SentenceBoundary().Split(block))
            .Select(segment => segment.Trim()).Where(segment => segment.Length > 0);
        foreach (var (context, i) in segments.Select((context, i) => (context, i)))
        {
            var words = WordToken().Matches(context).Select(match => VocabularyLexicon.LemmasByForm.GetValueOrDefault(match.Value))
                .OfType<string>().GroupBy(lemma => lemma, StringComparer.Ordinal);
            foreach (var word in words)
            {
                db.Add(new VocabularyOccurrence(Guid.NewGuid(), versionId, word.Key, kind,
                    questionId, passageId, clipId, i + 1, context, word.Count()));
                count++;
            }
        }
        return count;
    }

    public static async Task<int> Backfill(CatalogDbContext db, CancellationToken ct)
    {
        var count = 0;
        while (true)
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(8050101)", ct);
            var batch = await db.PracticeTestVersions
                .Where(version => version.PublishedAt != null && version.VocabularyIndexedAt == null)
                .OrderBy(version => version.Id).Take(12)
                .Include(version => version.Questions).Include(version => version.Passages)
                .Include(version => version.ListeningClips).AsSplitQuery().ToArrayAsync(ct);
            if (batch.Length == 0) return count;
            foreach (var version in batch) count += IndexPublishedVersion(db, version);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            db.ChangeTracker.Clear();
        }
    }
}
