using DailyEnglish.Api.Catalog;

namespace DailyEnglish.Api.Practice;

internal sealed record ScoreTarget(string Kind, decimal Value);
internal sealed record ScoreTargetOptions(string Kind, decimal Minimum, decimal Maximum, decimal Step, decimal Suggested);
internal sealed record ScoreReference(string Version, string SourceUrl);
internal sealed record SkillScore(int CorrectCount, int TotalCount, int? Score);

internal sealed record PracticeScoring(string Version, string SourceUrl, ScoreTargetOptions Target)
{
    // Fixed local estimates, using rounded midpoints of the Asahi Press practice-test ranges.
    // A new conversion table must receive a new version and leave this version readable.
    private static readonly int[] Listening = [15, 30, 40, 55, 70, 90, 110, 135, 160, 185, 215, 240, 265, 290, 320, 350, 385, 425, 465, 490];
    private static readonly int[] Reading = [15, 25, 35, 50, 60, 80, 100, 120, 145, 175, 200, 230, 260, 290, 320, 350, 380, 405, 445, 480];
    private const string ToeicSource = "https://www.asahipress.com/eng/tybm500/pdf/2023RC_4C.pdf#page=12";
    private const string IeltsReadingSource = "https://ielts.idp.com/turkey/results/scores/reading/en-gb";
    private const string IeltsListeningSource = "https://ielts.idp.com/thailand/results/scores/listening";

    private static readonly PracticeScoring ToeicFull = new("toeic-full-asahi-v1", ToeicSource, new("toeic-total", 10, 990, 5, 700));
    private static readonly PracticeScoring ToeicListening = new("toeic-listening-asahi-v1", ToeicSource, new("toeic-listening", 5, 495, 5, 350));
    private static readonly PracticeScoring ToeicReading = new("toeic-reading-asahi-v1", ToeicSource, new("toeic-reading", 5, 495, 5, 350));
    private static readonly PracticeScoring IeltsListening = new("ielts-listening-idp-v1", IeltsListeningSource, new("ielts-band", 4, 9, .5m, 6.5m));
    private static readonly PracticeScoring IeltsAcademic = new("ielts-academic-reading-idp-v1", IeltsReadingSource, new("ielts-band", 2.5m, 9, .5m, 6.5m));
    private static readonly PracticeScoring IeltsGeneral = new("ielts-general-reading-idp-v1", IeltsReadingSource, new("ielts-band", 3, 9, .5m, 6.5m));
    private static readonly Dictionary<string, PracticeScoring> Versions =
        new[] { ToeicFull, ToeicListening, ToeicReading, IeltsListening, IeltsAcademic, IeltsGeneral }
            .ToDictionary(scheme => scheme.Version);

    public ScoreReference Reference() => new(Version, SourceUrl);

    public static PracticeScoring? ByVersion(string? version) => version is null ? null : Versions[version];

    public static PracticeScoring? ForRanking(string? category) => category switch
    {
        "toeic-full" => ToeicFull,
        "toeic-listening" => ToeicListening,
        "toeic-reading" => ToeicReading,
        "ielts-listening" => IeltsListening,
        "ielts-academic-reading" => IeltsAcademic,
        "ielts-general-reading" => IeltsGeneral,
        _ => null,
    };

    public static PracticeScoring? For(string exam, int part, string? track, string? skill, int count, PracticeSelection? selection)
    {
        if (exam == "toeic")
        {
            return (selection?.Scope, selection?.Skill, count) switch
            {
                ("full", null, 200) => ToeicFull,
                ("skill", "listening", 100) => ToeicListening,
                ("skill", "reading", 100) => ToeicReading,
                _ => null,
            };
        }
        if (exam != "ielts" || part != 0 || count != 40 || selection is not null) return null;
        return skill == "listening" ? IeltsListening : track switch
        {
            "academic" => IeltsAcademic,
            "general" => IeltsGeneral,
            _ => null,
        };
    }

    public bool Accepts(ScoreTarget target) => target.Kind == Target.Kind &&
        target.Value >= Target.Minimum && target.Value <= Target.Maximum &&
        (target.Value - Target.Minimum) % Target.Step == 0;

    public int? ListeningScore(int correct) => Version is "toeic-full-asahi-v1" or "toeic-listening-asahi-v1"
        ? ToeicEstimate(Listening, correct) : null;

    public int? ReadingScore(int correct) => Version is "toeic-full-asahi-v1" or "toeic-reading-asahi-v1"
        ? ToeicEstimate(Reading, correct) : null;

    public decimal? ReadingBand(int total, int correct) => Version switch
    {
        "ielts-academic-reading-idp-v1" => IeltsReadingBands.Estimate("academic", total, correct),
        "ielts-general-reading-idp-v1" => IeltsReadingBands.Estimate("general", total, correct),
        _ => null,
    };

    public decimal? ListeningBand(int total, int correct) => Version == "ielts-listening-idp-v1"
        ? IeltsListeningBands.Estimate(total, correct) : null;

    private static int ToeicEstimate(int[] estimates, int correct) => correct switch
    {
        0 => 5,
        100 => 495,
        _ => estimates[(correct - 1) / 5],
    };
}
