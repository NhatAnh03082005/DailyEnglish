using System.Security.Claims;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal sealed record AttemptWordSource(Guid Id, string Lemma, string Exam, string Meaning, string Phonetic,
    string? Definition, string? PartOfSpeech, string? Example, string? PronunciationUrl, string Kind,
    string Context, int Frequency, int Segment, Guid TestVersionId, Guid SourceQuestionId, Guid? PassageId,
    Guid? ClipId, string SourceTitle, bool IsSaved);
internal sealed record AttemptVocabularyPage(AttemptWordSource[] Items, int Page, bool HasMore);
internal sealed record VocabularyAttemptScope(Guid VersionId, string Exam, string Title, DateTimeOffset? SubmittedAt, Guid[]? QuestionIds);

internal static class AttemptVocabulary
{
    public static async Task<IResult> List(Guid attemptId, string? kind, int? page, ClaimsPrincipal user,
        CatalogDbContext db, CancellationToken ct)
    {
        const int pageSize = 24;
        var index = page ?? 1;
        if (kind is not (null or "question" or "passage" or "transcript") || index is < 1 or > 10000)
            return VocabularyEndpoints.Error(400, "invalid_source_filter", "Bộ lọc nguồn từ không hợp lệ.");
        var viewer = AttemptEndpoints.Viewer(user);
        var scope = await Scope(db, viewer, attemptId, ct);
        if (scope is null)
            return VocabularyEndpoints.Error(404, "source_not_found", "Không tìm thấy bài làm của bạn.");
        if (scope.SubmittedAt is null)
            return VocabularyEndpoints.Error(409, "attempt_in_progress", "Từ vựng trong bài mở sau khi nộp bài.");

        var selected = SelectedQuestions(db, scope);
        var rows = await db.VocabularyOccurrences.AsNoTracking()
            .Where(row => row.TestVersionId == scope.VersionId && (kind == null || row.Kind == kind) &&
                selected.Any(q => row.QuestionId == q.Id ||
                    (row.PassageId != null && row.PassageId == q.PassageId) ||
                    (row.ClipId != null && row.ClipId == q.ListeningClipId)))
            .OrderBy(row => row.Kind).ThenBy(row => row.EntryLemma).ThenBy(row => row.Segment).ThenBy(row => row.Id)
            .Skip((index - 1) * pageSize).Take(pageSize + 1)
            .Select(row => new AttemptWordSource(row.Id, row.EntryLemma, scope.Exam, row.ContextMeaning ?? row.Entry.Meaning, row.Entry.Phonetic,
                row.Entry.Definition, row.Entry.PartOfSpeech, row.Entry.Example, row.Entry.PronunciationUrl,
                row.Kind, row.Context, row.Frequency, row.Segment, row.TestVersionId,
                selected.Where(q => row.QuestionId == q.Id ||
                    (row.PassageId != null && row.PassageId == q.PassageId) ||
                    (row.ClipId != null && row.ClipId == q.ListeningClipId))
                    .OrderBy(q => q.Position).Select(q => q.Id).First(),
                row.PassageId, row.ClipId, scope.Title,
                db.LearnerWords.Any(word => word.UserId == viewer && word.Exam == scope.Exam && word.Lemma == row.EntryLemma)))
            .ToArrayAsync(ct);
        return Results.Ok(new AttemptVocabularyPage(rows.Take(pageSize).ToArray(), index, rows.Length > pageSize));
    }

    public static Task<VocabularyAttemptScope?> Scope(CatalogDbContext db, Guid viewer, Guid attemptId, CancellationToken ct) =>
        db.Attempts.AsNoTracking().Where(x => x.Id == attemptId && x.UserId == viewer)
            .Select(x => new VocabularyAttemptScope(x.TestVersionId, x.TestVersion.PracticeTest.Exam,
                x.TestVersion.PublishedTitle ?? x.TestVersion.PracticeTest.Title, x.SubmittedAt, x.QuestionIds))
            .SingleOrDefaultAsync(ct);

    public static IQueryable<PracticeQuestion> SelectedQuestions(CatalogDbContext db, VocabularyAttemptScope scope)
    {
        var questions = db.Set<PracticeQuestion>().AsNoTracking().Where(q => q.PracticeTestVersionId == scope.VersionId);
        return scope.QuestionIds is null ? questions : questions.Where(q => scope.QuestionIds.Contains(q.Id));
    }
}
