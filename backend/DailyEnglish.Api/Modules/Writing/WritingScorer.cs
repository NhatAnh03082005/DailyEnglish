using System.Text.RegularExpressions;

namespace DailyEnglish.Api.Modules.Writing;

internal static partial class WritingScorer
{
    public const int MaxLength = 16_000;
    private static readonly string[] Transitions =
        ["however", "in contrast", "for example", "in addition", "therefore", "overall", "on the other hand", "as a result", "in conclusion", "whereas"];

    public static int CountWords(string essay) => Word().Count(essay);

    public static WritingFeedback Evaluate(WritingPrompt prompt, string essay)
    {
        var text = essay.Trim().Replace("\r\n", "\n").Replace('\r', '\n');
        var content = WritingPromptContent.Read(prompt);
        var words = Word().Matches(text).Select(word => word.Value.ToLowerInvariant()).ToArray();
        var missing = content.Signals.Where(signal => !signal.Terms.Any(term => Mentions(text, term))).ToArray();
        var covered = content.Signals.Length - missing.Length;
        var sufficient = words.Length >= prompt.MinimumWords;
        var paragraphs = ParagraphBreak().Split(text).Count(p => CountWords(p) >= 12);
        var transitions = Transitions.Count(term => Mentions(text, term));
        var sample = words.Take(100).ToArray();
        var distinct = sample.Distinct().Count();
        var variety = (decimal)distinct / Math.Max(1, sample.Length);
        var repetition = words.Where(word => word.Length >= 5).GroupBy(word => word)
            .MaxBy(group => group.Count());
        var sentences = SentenceBreak().Split(text).Select(CountWords).Where(count => count > 0).ToArray();
        var sentenceEndings = SentenceEnding().Count(text);
        var checks = MechanicalIssue().Matches(text).Select(issue => issue.Value.Trim()).Distinct().Take(3).ToArray();

        var taskScore = 3m + covered + (sufficient ? 1m : 0m);
        var structureScore = 3m + Math.Min(3, paragraphs) + (transitions >= 2 ? 1m : 0m);
        var vocabularyScore = variety switch { >= 0.65m => 6m, >= 0.52m => 5m, >= 0.4m => 4m, _ => 3m };
        if (repetition is not null && repetition.Count() * 8 >= words.Length && repetition.Count() >= 4) vocabularyScore -= 0.5m;
        var grammarScore = 3m + (sentenceEndings >= 4 ? 1m : 0m) +
            (sentences.Any(n => n >= 16) && sentences.Any(n => n is >= 5 and <= 12) ? 1m : 0m) +
            (sentenceEndings > 0 && checks.Length == 0 ? 1m : 0m) - (checks.Length > 0 ? 0.5m : 0m);
        var cap = words.Length switch
        {
            < 20 => 3m,
            _ when covered == 0 || words.Length < prompt.MinimumWords / 2 => 4m,
            _ when !sufficient => 5.5m,
            _ => 7m,
        };
        decimal Limit(decimal score) => Math.Clamp(score, 2m, cap);

        var feedback = new WritingCriterion[]
        {
            new(prompt.Task == 1 ? "Task Achievement" : "Task Response", Limit(taskScore),
                $"Bài có {words.Length}/{prompt.MinimumWords} từ và tìm thấy dấu hiệu liên quan đến {covered}/{content.Signals.Length} ý trong đề.",
                missing.Length > 0 ? $"Kiểm tra và phát triển thêm các ý: {string.Join("; ", missing.Select(signal => signal.Label))}."
                    : prompt.Task == 1 && prompt.Track == "academic" ? "Đối chiếu số liệu đã nêu với bảng và làm nổi bật xu hướng chính trong phần tổng quan."
                    : prompt.Task == 1 ? "Kiểm tra giọng điệu của thư và bảo đảm người nhận có thể hành động theo đề nghị của bạn."
                    : "Kiểm tra mỗi lập luận có giải thích và ví dụ cụ thể. Nêu rõ quan điểm của bạn nếu đề yêu cầu."),
            new("Coherence and Cohesion", Limit(structureScore),
                $"Phát hiện {paragraphs} đoạn có ít nhất 12 từ và {transitions} cụm chuyển ý trong danh sách kiểm tra.",
                paragraphs <= 1 ? "Tách phần mở bài, phần phát triển và phần kết để người đọc theo dõi từng ý."
                    : "Đọc câu mở đầu của từng đoạn theo thứ tự và kiểm tra chúng có dẫn dắt mạch lập luận rõ ràng hay không."),
            new("Lexical Resource", Limit(vocabularyScore),
                $"{distinct}/{sample.Length} từ trong mẫu tối đa 100 từ đầu là khác nhau.",
                repetition is not null && repetition.Count() >= 4 ? $"Từ “{repetition.Key}” xuất hiện {repetition.Count()} lần. Rà lại các chỗ lặp và giữ nguyên thuật ngữ khi cần."
                    : "Rà lại cách kết hợp từ và dùng từ cụ thể cho số liệu, ví dụ hoặc đối tượng trong bài."),
            new("Grammatical Range and Accuracy", Limit(grammarScore),
                checks.Length > 0 ? $"Tìm thấy mẫu cần rà soát: {string.Join(", ", checks.Select(check => $"“{check}”"))}."
                    : $"Tìm thấy {sentenceEndings} dấu kết câu. Kiểm tra tự động này chỉ bao quát một số mẫu hình thức.",
                "Đọc lại các câu dài để kiểm tra chủ ngữ, động từ, thì và dấu câu. Chia câu nếu hai ý chính chưa liên kết rõ."),
        };
        var band = Math.Round(feedback.Average(criterion => criterion.Estimate) * 2, MidpointRounding.AwayFromZero) / 2;
        return new(band, words.Length, "local-signals-v1", feedback);
    }

    private static bool Mentions(string text, string term) =>
        Regex.IsMatch(text, $@"(?<![\p{{L}}\p{{N}}]){Regex.Escape(term)}(?![\p{{L}}\p{{N}}])", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    [GeneratedRegex(@"[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*")]
    private static partial Regex Word();

    [GeneratedRegex(@"\n[^\S\n]*\n+")]
    private static partial Regex ParagraphBreak();

    [GeneratedRegex(@"(?<=[.!?])\s+")]
    private static partial Regex SentenceBreak();

    [GeneratedRegex(@"[.!?](?=\s|$)")]
    private static partial Regex SentenceEnding();

    [GeneratedRegex(@"\bi\b|[!?]{2,}|\b(?:he|she)\s+(?:are|have)\b|\bthey\s+(?:is|has)\b")]
    private static partial Regex MechanicalIssue();
}
