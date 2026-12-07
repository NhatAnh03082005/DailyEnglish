using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class CatalogEndpoints
{
    public static void MapPracticeCatalog(this WebApplication app)
    {
        app.MapGet("/api/practice-tests", ListPracticeTests)
            .WithName("listPracticeTests")
            .RequireAuthorization()
            .Produces(StatusCodes.Status401Unauthorized)
            .WithSummary("List published practice tests and the viewer's latest attempts.");
    }

    private static async Task<Results<Ok<PracticeTestSummary[]>, BadRequest<CatalogError>>> ListPracticeTests(
        string? exam, int? part, ClaimsPrincipal user, CatalogDbContext database, CancellationToken cancellationToken)
    {
        var examCode = exam?.Trim().ToLowerInvariant();
        if (examCode is not ("toeic" or "ielts") || part is null or < 1 or > 7)
            return TypedResults.BadRequest(new CatalogError("invalid_catalog_filter", "Chọn exam là toeic hoặc ielts và part từ 1 đến 7."));

        await AttemptEndpoints.ExpireCatalogAttempts(database, user, examCode, part.Value, cancellationToken);
        var viewer = AttemptEndpoints.Viewer(user);
        var now = DateTimeOffset.UtcNow;
        var tests = await database.PracticeTestVersions.AsNoTracking()
            .Where(version => version.PublishedAt != null && version.PracticeTest.Exam == examCode && version.PracticeTest.Part == part)
            .Where(version => !version.PracticeTest.Versions.Any(next => next.PublishedAt != null && next.Number > version.Number))
            .OrderBy(version => version.PracticeTest.Title)
            .ThenBy(version => version.PracticeTestId)
            .Select(version => new
            {
                version.PracticeTestId, version.PracticeTest.Title, version.PracticeTest.Exam,
                version.PracticeTest.Part, Count = version.Questions.Count, version.SuggestedMinutes,
                Active = database.Attempts.Where(x => x.UserId == viewer && x.TestVersion.PracticeTestId == version.PracticeTestId &&
                        x.SubmittedAt == null && (x.ExpiresAt == null || x.ExpiresAt > now))
                    .OrderByDescending(x => x.StartedAt).Select(x => (Guid?)x.Id).FirstOrDefault(),
                Latest = (from result in database.AttemptResults
                          join attempt in database.Attempts on result.AttemptId equals attempt.Id
                          where attempt.UserId == viewer && attempt.TestVersion.PracticeTestId == version.PracticeTestId
                          orderby result.SubmittedAt descending
                          select new { result.AttemptId, result.CorrectCount, result.TotalCount }).FirstOrDefault()
            })
            .ToArrayAsync(cancellationToken);

        return TypedResults.Ok(tests.Select(test => new PracticeTestSummary(test.PracticeTestId, test.Title, test.Exam,
            test.Part, test.Count, test.SuggestedMinutes, test.Active != null ? "in_progress" : test.Latest != null ? "completed" : "new",
            test.Latest?.CorrectCount, test.Active, test.Latest?.AttemptId, test.Latest?.TotalCount)).ToArray());
    }
}

internal sealed record PracticeTestSummary(
    Guid Id, string Title, string Exam, int Part, int QuestionCount, int SuggestedMinutes, string Status, int? LatestCorrect,
    Guid? ActiveAttemptId = null, Guid? LatestAttemptId = null, int? LatestTotal = null);

internal sealed record CatalogError(string Code, string Message);
