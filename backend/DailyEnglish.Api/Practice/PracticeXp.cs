using DailyEnglish.Api.Data;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Practice;

internal static class PracticeXp
{
    public static async Task<(int Xp, string Eligibility)> Award(CatalogDbContext db, Attempt attempt, int answered, int correct,
        int total, bool targetMet, decimal? converted, IReadOnlyList<Guid> correctedQuestions, DateTimeOffset submittedAt,
        CancellationToken ct)
    {
        var test = attempt.TestVersion.PracticeTest;
        var selection = PracticeSelection.Read(attempt.SelectionKey);
        var (requiredPercent, firstXp, repeatXp) = (test.Exam, selection?.Scope, test.Part, total, attempt.SourceAttemptId) switch
        {
            (_, _, _, _, not null) => (60, 0, 0),
            ("toeic", "full", _, _, _) => (80, 20, 5),
            ("toeic", "skill", _, _, _) or ("ielts", null, 0, 40, _) => (70, 15, 4),
            _ => (60, 10, 3),
        };
        if (answered == 0 || 100 * answered < total * requiredPercent) return (0, "insufficient-answers");
        if ((submittedAt - attempt.StartedAt).TotalSeconds < Math.Max(5, 2 * answered)) return (0, "too-fast");

        await XpLedger.LockUser(db, attempt.UserId, ct);
        Task<int> Grant(string kind, string key, int value) => XpLedger.Grant(db, attempt.UserId, XpLedger.Practice,
            attempt.Id, attempt.Id, kind, key, submittedAt, value, ct);
        var xp = 0;
        if (attempt.SourceAttemptId is not null)
        {
            foreach (var questionId in correctedQuestions.Take(5))
                xp += await Grant("mistake-corrected", questionId.ToString("D"), 2);
            return (xp, "eligible");
        }

        var testId = test.Id;
        var history = from prior in db.Attempts
            join result in db.AttemptResults on prior.Id equals result.AttemptId
            where prior.UserId == attempt.UserId && prior.SourceAttemptId == null &&
                (result.XpEligibility == "eligible" || result.XpEligibility == null && result.AwardedXp > 0)
            select new { prior.TestVersion.PracticeTestId, prior.SelectionKey, prior.ScoreVersion, Result = result };
        var scopeHistory = history.Where(x => x.PracticeTestId == testId && x.SelectionKey == attempt.SelectionKey);
        var bestRaw = await scopeHistory.Where(x => x.Result.TotalCount == total)
            .MaxAsync(x => (int?)x.Result.CorrectCount, ct);

        var scopeKey = $"{testId:D}:{attempt.SelectionKey ?? "default"}";
        var first = bestRaw is null && !await scopeHistory.AnyAsync(ct) ? await Grant("practice-completion", scopeKey, firstXp) : 0;
        xp += first > 0 ? first : await Grant("practice-repeat", $"{scopeKey}:{XpLedger.UtcDay(submittedAt)}", repeatXp);

        var scheme = PracticeScoring.ByVersion(attempt.ScoreVersion);
        var bestScaled = scheme is null ? null : await BestScaled(scheme.Target.Kind,
            history.Where(x => x.ScoreVersion == attempt.ScoreVersion).Select(x => x.Result), ct);
        var improved = scheme is null ? bestRaw is null || correct > bestRaw :
            converted is not null && (bestScaled is null || converted > bestScaled);
        var hasRecord = scheme is null ? bestRaw is not null : bestScaled is not null;
        var floor = Math.Ceiling(.6m * total);
        var meaningfulTarget = attempt.TargetValue is { } value
            ? value >= scheme!.Target.Suggested && value >= (bestScaled ?? 0)
            : attempt.TargetCorrect >= floor && attempt.TargetCorrect >= (bestRaw ?? 0);
        if (targetMet && improved && meaningfulTarget)
        {
            xp += await Grant("target-met", attempt.Id.ToString("D"), 10);
            if (attempt.TargetValue is { } target ? converted > target : correct > attempt.TargetCorrect)
                xp += await Grant("target-exceeded", attempt.Id.ToString("D"), 5);
        }
        if (hasRecord && improved && correct >= floor)
            xp += await Grant("personal-record", attempt.Id.ToString("D"), 10);
        return (xp, "eligible");
    }

    private static Task<decimal?> BestScaled(string kind, IQueryable<ScoredAttempt> history, CancellationToken ct) => kind switch
    {
        "toeic-total" => history.MaxAsync(result => (decimal?)result.ToeicTotalScore, ct),
        "toeic-listening" => history.MaxAsync(result => (decimal?)result.ListeningScore, ct),
        "toeic-reading" => history.MaxAsync(result => (decimal?)result.ReadingScore, ct),
        "ielts-band" => history.MaxAsync(result => result.ListeningBand ?? result.ReadingBand, ct),
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };
}
