using System.Linq.Expressions;
using System.Security.Claims;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Vocabulary;

internal sealed record VocabularySetSummary(Guid Id, string Exam, string Title, string Description, int Revision,
    int WordCount, DateTimeOffset? PublishedAt);
internal sealed record VocabularySetWord(Guid OccurrenceId, string Exam, string Lemma, string Meaning, string Phonetic,
    string? Definition, string? PartOfSpeech, string? Example, string? PronunciationUrl, string Kind, string Context,
    int Frequency, Guid TestVersionId, int VersionNumber, string SourceTitle, bool HasAudio = false);
internal sealed record VocabularySetDetail(VocabularySetSummary Set, VocabularySetWord[] Words, string[]? SavedLemmas = null);
internal sealed record VocabularySetPage(VocabularySetSummary[] Items, int Page, bool HasMore);
internal sealed record VocabularySetSourcePage(VocabularySetWord[] Items, int Page, bool HasMore);
internal sealed record VocabularySetDraftRequest(int Revision, string? Exam, string? Title, string? Description, Guid[]? OccurrenceIds);
internal sealed record PublishVocabularySetRequest(int Revision);

internal static class VocabularySetEndpoints
{
    private const int PageSize = 20;
    private const int MaxWords = 50;
    private static readonly Expression<Func<VocabularyOccurrence, VocabularySetWord>> WordView = occurrence =>
        new VocabularySetWord(occurrence.Id, occurrence.TestVersion.PracticeTest.Exam, occurrence.EntryLemma,
            occurrence.ContextMeaning ?? occurrence.Entry.Meaning, occurrence.Entry.Phonetic, occurrence.Entry.Definition, occurrence.Entry.PartOfSpeech,
            occurrence.Entry.Example, occurrence.Entry.PronunciationUrl, occurrence.Kind, occurrence.Context,
            occurrence.Frequency, occurrence.TestVersionId, occurrence.TestVersion.Number,
            occurrence.TestVersion.PublishedTitle ?? occurrence.TestVersion.PracticeTest.Title);

    public static void MapVocabularySets(this WebApplication app)
    {
        var reader = app.MapGroup("/api/vocabulary/sets").WithTags("Vocabulary").RequireAuthorization();
        reader.MapGet("", (string? exam, int? page, CatalogDbContext db, CancellationToken ct) =>
            List(exam, page, true, db, ct)).WithName("listPublishedVocabularySets").Produces<VocabularySetPage>();
        reader.MapGet("/{id:guid}", (Guid id, ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
            Read(id, true, db, ct, AttemptEndpoints.Viewer(user))).WithName("getPublishedVocabularySet").Produces<VocabularySetDetail>().Produces(404);
        reader.MapGet("/{id:guid}/media/{occurrenceId:guid}/audio", ReadWordAudio)
            .WithName("readPublishedVocabularyWordAudio").Produces(200, contentType: "audio/mpeg").Produces(404);

        var admin = app.MapGroup("/api/admin/etl").WithTags("ETL Vocabulary")
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        admin.MapGet("/word-sources", Sources).WithName("listAdminVocabularySources").Produces<VocabularySetSourcePage>();
        admin.MapGet("/word-sets", (string? exam, int? page, CatalogDbContext db, CancellationToken ct) =>
            List(exam, page, false, db, ct)).WithName("listAdminVocabularySets").Produces<VocabularySetPage>();
        admin.MapGet("/word-sets/{id:guid}", (Guid id, CatalogDbContext db, CancellationToken ct) =>
            Read(id, false, db, ct)).WithName("getAdminVocabularySet").Produces<VocabularySetDetail>().Produces(404);
        var write = admin.MapGroup("").AddEndpointFilter(async (call, next) =>
        {
            var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
                ?? (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
            return origin is not null && string.Equals(call.HttpContext.Request.Headers.Origin, origin, StringComparison.Ordinal)
                ? await next(call) : VocabularyEndpoints.Error(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
        });
        write.MapPut("/word-sets/{id:guid}", Save).WithName("saveVocabularySet")
            .WithMetadata(new RequestSizeLimitAttribute(8192)).Produces<VocabularySetDetail>().Produces<VocabularySetDetail>(201)
            .Produces(400).Produces(409);
        write.MapPost("/word-sets/{id:guid}/publish", Publish).WithName("publishVocabularySet")
            .Produces<VocabularySetDetail>().Produces(400).Produces(404).Produces(409);
    }

    private static async Task<IResult> Sources(string? exam, string? kind, string? q, int? page,
        CatalogDbContext db, CancellationToken ct)
    {
        var index = page ?? 1;
        var term = q?.Trim().ToLowerInvariant();
        if (!IsExam(exam) || kind is not (null or "question" or "passage" or "transcript") ||
            term?.Length > 120 || !IsPage(index))
            return VocabularyEndpoints.Error(400, "invalid_source_filter", "Kiểm tra kỳ thi, nguồn từ hoặc nội dung tìm kiếm.");
        var words = await PublishedSources(db).Where(word => word.TestVersion.PracticeTest.Exam == exam &&
                (kind == null || word.Kind == kind) && (string.IsNullOrEmpty(term) || word.EntryLemma.Contains(term) ||
                (word.TestVersion.PublishedTitle ?? word.TestVersion.PracticeTest.Title).ToLower().Contains(term)))
            .OrderBy(word => word.EntryLemma).ThenBy(word => word.TestVersion.PublishedTitle ?? word.TestVersion.PracticeTest.Title)
            .ThenByDescending(word => word.TestVersion.Number).ThenBy(word => word.Id)
            .Skip((index - 1) * PageSize).Take(PageSize + 1).Select(WordView).ToArrayAsync(ct);
        return Results.Ok(new VocabularySetSourcePage(words.Take(PageSize).ToArray(), index, words.Length > PageSize));
    }

    private static async Task<IResult> List(string? exam, int? page, bool publishedOnly, CatalogDbContext db, CancellationToken ct)
    {
        var index = page ?? 1;
        if ((exam is not null && !IsExam(exam)) || !IsPage(index))
            return VocabularyEndpoints.Error(400, "invalid_set_filter", "Bộ lọc bộ từ không hợp lệ.");
        const string inspiredPrefix = "IELTS CAM Inspired ";
        var sets = db.Set<VocabularySet>().AsNoTracking()
            .Where(x => (exam == null || x.Exam == exam) && (!publishedOnly || x.PublishedAt != null));
        var ordered = publishedOnly && exam == "ielts"
            ? sets.OrderByDescending(x => x.Title.StartsWith(inspiredPrefix) ? x.Title.Substring(inspiredPrefix.Length, 2) : "")
                .ThenBy(x => x.Title.StartsWith(inspiredPrefix) ? x.Title : "")
                .ThenByDescending(x => x.PublishedAt ?? x.CreatedAt)
            : sets.OrderByDescending(x => x.PublishedAt ?? x.CreatedAt);
        var rows = await ordered.ThenBy(x => x.Id)
            .Skip((index - 1) * PageSize).Take(PageSize + 1)
            .Select(x => new VocabularySetSummary(x.Id, x.Exam, x.Title, x.Description, x.Revision, x.Items.Count, x.PublishedAt))
            .ToArrayAsync(ct);
        return Results.Ok(new VocabularySetPage(rows.Take(PageSize).ToArray(), index, rows.Length > PageSize));
    }

    private static async Task<IResult> Read(Guid id, bool publishedOnly, CatalogDbContext db, CancellationToken ct, Guid? viewer = null)
    {
        var set = await db.Set<VocabularySet>().AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == id && (!publishedOnly || x.PublishedAt != null), ct);
        return set is null ? MissingSet() : Results.Ok(await Detail(set, db, ct, viewer));
    }

    private static async Task<IResult> ReadWordAudio(Guid id, Guid occurrenceId, CatalogDbContext db, HttpContext http, CancellationToken ct)
    {
        var lemma = await SetWords(db, id).Where(word => word.Id == occurrenceId && db.Set<VocabularySet>()
                .Any(set => set.Id == id && set.PublishedAt != null))
            .Select(word => word.EntryLemma).SingleOrDefaultAsync(ct);
        return VocabularyEndpoints.Audio(lemma, http);
    }

    private static async Task<IResult> Save(Guid id, VocabularySetDraftRequest input, ClaimsPrincipal user,
        CatalogDbContext db, CancellationToken ct)
    {
        var title = input.Title?.Trim();
        var description = input.Description?.Trim() ?? "";
        if (id == Guid.Empty || input.Revision < 0 || !IsExam(input.Exam) || title is not { Length: > 0 and <= 120 } ||
            description.Length > 400 || title.Contains('\0') || description.Contains('\0') ||
            input.OccurrenceIds is not { Length: >= 1 and <= MaxWords } ids ||
            ids.Contains(Guid.Empty) || ids.Distinct().Count() != ids.Length)
            return VocabularyEndpoints.Error(400, "invalid_set", "Nhập tên bộ từ, chọn kỳ thi và từ 1 đến 50 ngữ cảnh khác nhau.");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await Lock(db, id, ct);
        var set = await db.Set<VocabularySet>().FindAsync([id], ct);
        if (set?.PublishedAt is not null)
            return VocabularyEndpoints.Error(409, "set_published", "Bộ từ đã xuất bản. Hãy tạo bộ mới nếu cần thay đổi.");
        var created = set is null;
        if (set is not null && set.Exam == input.Exam && set.Title == title && set.Description == description)
        {
            var currentIds = await db.Set<VocabularySetItem>().Where(x => x.SetId == id).OrderBy(x => x.Position)
                .Select(x => x.OccurrenceId).ToArrayAsync(ct);
            if (currentIds.SequenceEqual(ids)) return Results.Ok(await Detail(set, db, ct));
        }
        if ((set?.Revision ?? 0) != input.Revision) return Changed();

        var terms = await PublishedSources(db)
            .Where(word => word.TestVersion.PracticeTest.Exam == input.Exam && ids.Contains(word.Id))
            .Select(x => x.EntryLemma).ToArrayAsync(ct);
        if (terms.Length != ids.Length)
            return VocabularyEndpoints.Error(400, "invalid_set_source", "Chỉ chọn từ đã trích từ đề đã xuất bản của kỳ thi này.");
        if (terms.Distinct(StringComparer.Ordinal).Count() != ids.Length)
            return VocabularyEndpoints.Error(400, "duplicate_lemma", "Mỗi từ chỉ xuất hiện một lần trong cùng bộ.");

        if (set is null)
        {
            set = new() { Id = id, CreatedBy = AttemptEndpoints.Viewer(user), CreatedAt = DateTimeOffset.UtcNow,
                Exam = input.Exam!, Title = title };
            db.Add(set);
        }
        else await db.Set<VocabularySetItem>().Where(x => x.SetId == id).ExecuteDeleteAsync(ct);
        set.Exam = input.Exam!;
        set.Title = title;
        set.Description = description;
        set.Revision++;
        db.AddRange(ids.Select((item, index) => new VocabularySetItem(id, item, index + 1)));
        await db.SaveChangesAsync(ct);
        var detail = await Detail(set, db, ct);
        await transaction.CommitAsync(ct);
        return created ? Results.Created($"/api/admin/etl/word-sets/{id}", detail) : Results.Ok(detail);
    }

    private static async Task<IResult> Publish(Guid id, PublishVocabularySetRequest input, ClaimsPrincipal user,
        CatalogDbContext db, CancellationToken ct)
    {
        if (input.Revision < 1)
            return VocabularyEndpoints.Error(400, "invalid_set_revision", "Lưu bản nháp trước khi xuất bản.");
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await Lock(db, id, ct);
        var set = await db.Set<VocabularySet>().FindAsync([id], ct);
        if (set is null) return MissingSet();
        if (set.Revision != input.Revision) return Changed();
        if (set.PublishedAt is null)
        {
            set.PublishedAt = DateTimeOffset.FromUnixTimeMilliseconds(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
            set.PublishedBy = AttemptEndpoints.Viewer(user);
            await db.SaveChangesAsync(ct);
        }
        var detail = await Detail(set, db, ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(detail);
    }

    private static IQueryable<VocabularyOccurrence> PublishedSources(CatalogDbContext db) =>
        db.VocabularyOccurrences.AsNoTracking().Where(word => db.AvailablePracticeVersions.Any(version => version.Id == word.TestVersionId));

    internal static IQueryable<VocabularyOccurrence> SetWords(CatalogDbContext db, Guid id) =>
        from item in db.Set<VocabularySetItem>().AsNoTracking()
        join word in PublishedSources(db) on item.OccurrenceId equals word.Id
        where item.SetId == id
        orderby item.Position
        select word;

    private static async Task<VocabularySetDetail> Detail(VocabularySet set, CatalogDbContext db, CancellationToken ct, Guid? viewer = null)
    {
        var words = await SetWords(db, set.Id).Select(WordView).ToArrayAsync(ct);
        string[]? saved = null;
        if (viewer is { } userId)
        {
            words = words.Select(word => word with { HasAudio = WordQuizRules.HasAudio(word.Lemma) }).ToArray();
            var lemmas = words.Select(word => word.Lemma).ToArray();
            saved = await db.LearnerWords.AsNoTracking().Where(word => word.UserId == userId && word.Exam == set.Exam &&
                lemmas.Contains(word.Lemma)).Select(word => word.Lemma).ToArrayAsync(ct);
        }
        return new(new(set.Id, set.Exam, set.Title, set.Description, set.Revision, words.Length, set.PublishedAt), words, saved);
    }

    private static Task<int> Lock(CatalogDbContext db, Guid id, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({"word-set:" + id}, 0))", ct);

    private static bool IsExam(string? exam) => exam is "toeic" or "ielts";
    private static bool IsPage(int page) => page is >= 1 and <= 10000;
    private static IResult Changed() => VocabularyEndpoints.Error(409, "set_changed", "Bản nháp đã thay đổi. Hãy mở lại bộ từ.");
    private static IResult MissingSet() => VocabularyEndpoints.Error(404, "set_not_found", "Không tìm thấy bộ từ.");
}
