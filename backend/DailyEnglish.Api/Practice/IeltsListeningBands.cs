namespace DailyEnglish.Api.Practice;

internal static class IeltsListeningBands
{
    // Reference ranges: https://ielts.idp.com/thailand/results/scores/listening
    private static readonly (int Marks, decimal Band)[] Thresholds =
        [(39, 9m), (37, 8.5m), (35, 8m), (32, 7.5m), (30, 7m), (26, 6.5m),
         (23, 6m), (18, 5.5m), (16, 5m), (13, 4.5m), (11, 4m)];

    public static decimal? Estimate(int total, int correct)
    {
        if (total != 40) return null;
        foreach (var (marks, band) in Thresholds)
            if (correct >= marks) return band;
        return null;
    }
}
