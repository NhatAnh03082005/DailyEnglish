namespace DailyEnglish.Api.Practice;

internal static class IeltsReadingBands
{
    // Reference thresholds for an estimate, not official grading of these authored tests.
    // https://ielts.idp.com/turkey/results/scores/reading/en-gb
    private static readonly (int Marks, decimal Band)[] Academic =
        [(39, 9m), (37, 8.5m), (35, 8m), (33, 7.5m), (30, 7m), (27, 6.5m), (23, 6m),
         (19, 5.5m), (15, 5m), (13, 4.5m), (10, 4m), (8, 3.5m), (6, 3m), (4, 2.5m)];
    private static readonly (int Marks, decimal Band)[] General =
        [(40, 9m), (39, 8.5m), (37, 8m), (36, 7.5m), (34, 7m), (32, 6.5m), (30, 6m),
         (27, 5.5m), (23, 5m), (19, 4.5m), (15, 4m), (12, 3.5m), (9, 3m)];

    public static decimal? Estimate(string? track, int total, int correct)
    {
        if (total != 40 || track is not ("academic" or "general")) return null;
        var thresholds = track == "academic" ? Academic : General;
        foreach (var (marks, band) in thresholds)
            if (correct >= marks) return band;
        return null;
    }
}
