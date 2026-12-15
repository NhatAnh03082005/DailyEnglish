using DailyEnglish.Api.Data;
using DailyEnglish.Api.Modules.Etl;
using DailyEnglish.Api.Practice;
using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class CatalogEndpoints
{
    private const int PageSize = 16;
    private static readonly StringComparer CatalogTitleComparer = StringComparer.Create(CultureInfo.GetCultureInfo("vi-VN"),
        CompareOptions.IgnoreCase | CompareOptions.NumericOrdering);

    public static void MapPracticeCatalog(this WebApplication app)
    {
        app.MapGet("/api/practice-tests", ListPracticeTests)
            .WithName("listPracticeTests")
            .RequireAuthorization()
            .Produces(StatusCodes.Status401Unauthorized)
            .WithSummary("List published practice tests and the viewer's latest attempts.");
        app.MapPut("/api/practice-tests/{testId:guid}/bookmark", Bookmark)
            .WithName("setPracticeBookmark").RequireAuthorization().Produces(204);
    }

    private static async Task<IResult> Bookmark(Guid testId, SetPracticeBookmark request, HttpContext context,
        CatalogDbContext database, IConfiguration configuration, IWebHostEnvironment environment, CancellationToken ct)
    {
        var origin = configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
            ?? (environment.IsDevelopment() ? "http://localhost:3000" : null);
        if (origin is null || context.Request.Headers.Origin != origin)
            return Results.Json(new CatalogError("invalid_origin", "Nguồn yêu cầu không hợp lệ."), statusCode: 403);
        if (request.Saved is null) return Results.BadRequest(new CatalogError("invalid_bookmark", "Chọn lưu hoặc bỏ lưu đề."));
        if (!await database.AvailablePracticeVersions.AnyAsync(x => x.PracticeTestId == testId, ct))
            return Results.NotFound(new CatalogError("test_not_found", "Đề luyện này không khả dụng."));
        var viewer = AttemptEndpoints.Viewer(context.User);
        if (request.Saved.Value)
            await database.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO practice_bookmarks ("UserId", "TestId", "SavedAt")
                VALUES ({viewer}, {testId}, {DateTimeOffset.UtcNow})
                ON CONFLICT ("UserId", "TestId") DO NOTHING
                """, ct);
        else
            await database.Set<PracticeBookmark>().Where(x => x.UserId == viewer && x.TestId == testId).ExecuteDeleteAsync(ct);
        return Results.NoContent();
    }

    private static async Task<Results<Ok<PracticeTestSummary[]>, BadRequest<CatalogError>>> ListPracticeTests(
        string? exam, int? part, string? track, string? skill, string? scope, int? questionCount, string? questionType,
        string? q, string? collection, string? status, string? sort, int? page,
        ClaimsPrincipal user, HttpContext context, CatalogDbContext database, CancellationToken cancellationToken)
    {
        q = q?.Trim();
        if (q?.Length > 120 || collection is not (null or "dailyenglish" or "wikibooks" or "etl-fixture" or "study4" or "dol") ||
            status is not (null or "new" or "in_progress" or "completed") || sort is not (null or "title" or "newest" or "saved"))
            return TypedResults.BadRequest(new CatalogError("invalid_catalog_filter", "Kiểm tra tên đề, bộ đề, trạng thái và cách sắp xếp."));
        if (page is < 1)
            return TypedResults.BadRequest(new CatalogError("invalid_catalog_page", "Số trang phải lớn hơn hoặc bằng 1."));
        var viewer = AttemptEndpoints.Viewer(user);
        var bookmarks = await database.Set<PracticeBookmark>().Where(x => x.UserId == viewer)
            .ToDictionaryAsync(x => x.TestId, x => x.SavedAt, cancellationToken);
        Ok<PracticeTestSummary[]> CatalogResult(IEnumerable<CatalogEntry> entries) =>
            TypedResults.Ok(Result(entries, bookmarks, q, collection, status, sort, page, context.Response));

        var examCode = exam?.Trim().ToLowerInvariant();
        if (scope is not null)
        {
            var selection = new PracticeSelection(scope, examCode == "toeic" ? skill : null, part, questionCount, questionType);
            if (examCode is null || !selection.IsValid(examCode) ||
                (examCode == "toeic" ? track is not null : skill is not ("reading" or "listening") ||
                    (skill == "listening" ? track is not null : track is not (null or "academic" or "general"))))
                return TypedResults.BadRequest(new CatalogError("invalid_catalog_filter", "Kiểm tra phạm vi và bộ lọc câu hỏi."));
            var entries = await ListSelections(database, user, examCode,
                examCode == "ielts" && skill == "reading" ? track ?? "academic" : null,
                examCode == "ielts" && skill == "listening" ? "listening" : null, selection, cancellationToken);
            return CatalogResult(entries);
        }
        if (questionCount is not null || questionType is not null)
            return TypedResults.BadRequest(new CatalogError("invalid_catalog_filter", "Chọn kiểu luyện trước khi lọc câu hỏi."));
        var skillCode = skill?.Trim().ToLowerInvariant();
        var listening = examCode == "ielts" && skillCode == "listening";
        var trackCode = examCode == "ielts" && !listening ? track?.Trim().ToLowerInvariant() ?? "academic" : null;
        var section = examCode == "ielts" ? part ?? 0 : part;
        if (examCode == "toeic" ? section is null or < 1 or > 7 || track is not null || skill is not null
            : examCode != "ielts" || section < 0 || (listening
                ? section > 4 || track is not null
                : section > 3 || skillCode is not (null or "reading") || trackCode is not ("academic" or "general")))
            return TypedResults.BadRequest(new CatalogError("invalid_catalog_filter", "Kiểm tra kỳ thi, kỹ năng, Part hoặc loại bài IELTS Reading."));

        var storedSkill = listening ? "listening" : null;
        await AttemptEndpoints.ExpireCatalogAttempts(database, user, examCode!, section!.Value, trackCode, storedSkill, cancellationToken);
        var now = DateTimeOffset.UtcNow;
        var tests = await database.AvailablePracticeVersions.AsNoTracking()
            .Where(version => version.PracticeTest.Exam == examCode &&
                version.PracticeTest.Part == section && version.PracticeTest.Track == trackCode && version.PracticeTest.Skill == storedSkill)
            .Where(version => !version.PracticeTest.Versions.Any(next => next.PublishedAt != null && next.Number > version.Number))
            .OrderBy(version => version.PublishedTitle ?? version.PracticeTest.Title)
            .ThenBy(version => version.PracticeTestId)
            .Select(version => new
            {
                version.PracticeTestId, Title = version.PublishedTitle ?? version.PracticeTest.Title,
                version.PracticeTest.Exam, version.PracticeTest.Slug,
                version.PracticeTest.Part, version.PracticeTest.Track, version.PracticeTest.Skill, Count = version.Questions.Count,
                version.SuggestedMinutes, PublishedAt = version.PublishedAt!.Value,
                Active = database.Attempts.Where(x => x.UserId == viewer && x.TestVersion.PracticeTestId == version.PracticeTestId && x.SelectionKey == null &&
                        x.SourceAttemptId == null && x.SubmittedAt == null && (x.ExpiresAt == null || x.ExpiresAt > now))
                    .OrderByDescending(x => x.StartedAt).Select(x => (Guid?)x.Id).FirstOrDefault(),
                Latest = (from result in database.AttemptResults
                          join attempt in database.Attempts on result.AttemptId equals attempt.Id
                          where attempt.UserId == viewer && attempt.TestVersion.PracticeTestId == version.PracticeTestId &&
                              attempt.SelectionKey == null && attempt.SourceAttemptId == null
                          orderby result.SubmittedAt descending
                          select new { result.AttemptId, result.CorrectCount, result.TotalCount }).FirstOrDefault()
            })
            .ToArrayAsync(cancellationToken);

        var catalog = tests.Select(test => new CatalogEntry(new PracticeTestSummary(test.PracticeTestId, test.Title, test.Exam,
            test.Part, test.Count, test.SuggestedMinutes, test.Active != null ? "in_progress" : test.Latest != null ? "completed" : "new",
            test.Latest?.CorrectCount, test.Active, test.Latest?.AttemptId, test.Latest?.TotalCount,
            EtlSources.Attribution(test.Slug), test.Track, test.Skill,
            TargetOptions: PracticeScoring.For(test.Exam, test.Part, test.Track, test.Skill, test.Count, null)?.Target,
            Collection: EtlSources.Collection(test.Slug)), test.PublishedAt));
        var projected = section > 0
            ? await ListSelections(database, user, examCode!, trackCode, storedSkill,
                new PracticeSelection("part", Part: section), cancellationToken) : [];
        return CatalogResult(catalog.Concat(projected));
    }

    private static async Task<CatalogEntry[]> ListSelections(CatalogDbContext db, ClaimsPrincipal user, string exam,
        string? track, string? skill, PracticeSelection selection, CancellationToken ct)
    {
        var key = selection.Key();
        await AttemptEndpoints.ExpireCatalogAttempts(db, user, exam, 0, track, skill, ct, key);
        var versions = await db.AvailablePracticeVersions.AsNoTracking().Include(x => x.PracticeTest)
            .Include(x => x.Questions).AsSplitQuery()
            .Where(x => x.PracticeTest.Exam == exam && x.PracticeTest.Part == 0 &&
                x.PracticeTest.Track == track && x.PracticeTest.Skill == skill &&
                (selection.Scope != "part" || x.EtlContentHash != null && x.Questions.Any(question => question.Part == selection.Part)))
            .Where(x => !x.PracticeTest.Versions.Any(next => next.PublishedAt != null && next.Number > x.Number))
            .OrderBy(x => x.PublishedTitle ?? x.PracticeTest.Title).ThenBy(x => x.PracticeTestId).ToArrayAsync(ct);
        var ids = versions.Select(x => x.PracticeTestId).ToArray();
        var viewer = AttemptEndpoints.Viewer(user);
        var attempts = await db.Attempts.AsNoTracking()
            .Where(x => x.UserId == viewer && x.SourceAttemptId == null && x.SelectionKey == key && ids.Contains(x.TestVersion.PracticeTestId))
            .Select(x => new
            {
                x.Id, x.StartedAt, x.SubmittedAt, x.ExpiresAt, x.TestVersion.PracticeTestId, Count = x.QuestionIds!.Length,
                Result = db.AttemptResults.Where(result => result.AttemptId == x.Id)
                    .Select(result => new { result.CorrectCount, result.TotalCount }).FirstOrDefault(),
            }).ToArrayAsync(ct);
        var now = DateTimeOffset.UtcNow;
        return versions.Select(version =>
        {
            var test = version.PracticeTest;
            var (questions, sizes) = selection.Select(version);
            var history = attempts.Where(x => x.PracticeTestId == test.Id);
            var active = history.Where(x => x.SubmittedAt == null && (x.ExpiresAt == null || x.ExpiresAt > now))
                .MaxBy(x => x.StartedAt);
            var latest = history.Where(x => x.Result is not null).MaxBy(x => x.SubmittedAt);
            var count = active?.Count ?? questions.Length;
            return new CatalogEntry(new PracticeTestSummary(test.Id, version.PublishedTitle ?? test.Title, test.Exam,
                selection.Scope == "part" ? selection.Part!.Value : 0, count, selection.Minutes(version, count),
                active is not null ? "in_progress" : latest is not null ? "completed" : "new",
                latest?.Result?.CorrectCount, active?.Id, latest?.Id, latest?.Result?.TotalCount,
                EtlSources.Attribution(test.Slug), test.Track, test.Skill, selection, sizes,
                PracticeScoring.For(test.Exam, 0, test.Track, test.Skill, count, selection)?.Target,
                Collection: EtlSources.Collection(test.Slug)), version.PublishedAt!.Value);
        }).ToArray();
    }

    private static PracticeTestSummary[] Result(IEnumerable<CatalogEntry> entries, Dictionary<Guid, DateTimeOffset> bookmarks,
        string? q, string? collection, string? status, string? sort, int? page, HttpResponse response)
    {
        var culture = CultureInfo.GetCultureInfo("vi-VN");
        var term = q?.Replace('đ', 'd').Replace('Đ', 'D');
        var matching = entries.Where(x => (status == null || x.Test.Status == status) &&
            (collection == null || x.Test.Collection == collection) &&
            (string.IsNullOrEmpty(term) || CultureInfo.InvariantCulture.CompareInfo.IndexOf(x.Test.Title.Replace('đ', 'd').Replace('Đ', 'D'), term,
                CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0));
        var ordered = sort switch
        {
            "saved" => matching.OrderByDescending(x => bookmarks.GetValueOrDefault(x.Test.Id))
                .ThenByDescending(x => x.PublishedAt),
            "newest" => matching.OrderByDescending(x => x.PublishedAt),
            "title" => matching.OrderBy(x => x.Test.Title, StringComparer.Create(culture, true)),
            _ => matching.OrderBy(x => CatalogGroup(x.Test)).ThenByDescending(x => InspiredBook(x.Test))
                .ThenBy(x => x.Test.Title, CatalogTitleComparer),
        };
        var tests = ordered.ThenBy(x => x.Test.Id).Select(x => x.Test).ToArray();
        response.Headers["X-Total-Count"] = tests.Length.ToString(CultureInfo.InvariantCulture);
        if (page is int requestedPage)
        {
            var lastPage = Math.Max(1, (int)Math.Ceiling((double)tests.Length / PageSize));
            tests = tests.Skip((Math.Min(requestedPage, lastPage) - 1) * PageSize).Take(PageSize).ToArray();
        }
        return tests.Select(test => test with { Bookmarked = bookmarks.ContainsKey(test.Id) }).ToArray();
    }

    private static int CatalogGroup(PracticeTestSummary test)
    {
        if (test.Exam == "ielts")
            return test.Title.Contains("Inspired ", StringComparison.OrdinalIgnoreCase) ? 0 : 1;
        if (test.Title.StartsWith("(Old format)", StringComparison.OrdinalIgnoreCase)) return 2;
        return test.Title.StartsWith("TOEIC LR Collection ", StringComparison.OrdinalIgnoreCase) ? 0 : 1;
    }

    private static int InspiredBook(PracticeTestSummary test)
    {
        const string prefix = "Inspired ";
        var position = test.Title.IndexOf(prefix, StringComparison.OrdinalIgnoreCase);
        if (test.Exam != "ielts" || position < 0) return 0;
        var number = test.Title.AsSpan(position + prefix.Length).TrimStart();
        var separator = number.IndexOfAny(' ', '-', '–');
        return int.TryParse(separator < 0 ? number : number[..separator], NumberStyles.None,
            CultureInfo.InvariantCulture, out var book) ? book : 0;
    }

    private sealed record CatalogEntry(PracticeTestSummary Test, DateTimeOffset PublishedAt);
}

internal sealed record PracticeTestSummary(
    Guid Id, string Title, string Exam, int Part, int QuestionCount, int SuggestedMinutes, string Status, int? LatestCorrect,
    Guid? ActiveAttemptId = null, Guid? LatestAttemptId = null, int? LatestTotal = null, PracticeSource? Source = null,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    string? Track = null,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    string? Skill = null,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    PracticeSelection? Selection = null,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    int[]? AvailableQuestionCounts = null,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    ScoreTargetOptions? TargetOptions = null,
    string? Collection = null,
    bool Bookmarked = false);

internal sealed record CatalogError(string Code, string Message);
