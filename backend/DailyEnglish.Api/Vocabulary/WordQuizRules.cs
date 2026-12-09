using System.Text;

namespace DailyEnglish.Api.Vocabulary;

internal static class WordQuizRules
{
    public const string ChooseMeaning = "choose-meaning";
    public const string ChooseWord = "choose-word";
    public const string FillBlank = "fill-blank";
    public const string Listen = "listen";
    public const string Rewrite = "rewrite";

    public static bool IsMode(string mode) => mode is ChooseMeaning or ChooseWord or FillBlank or Listen or Rewrite;

    public static WordExercise? Build(WordQuiz quiz, LearnerWord word, int position, IReadOnlyList<VocabularyEntry> lexicon)
    {
        string[] choices = [];
        int correctIndex = -1;
        string? prompt = null;
        string? expected = null;
        switch (quiz.Mode)
        {
            case ChooseMeaning:
                (choices, correctIndex) = Options(word.Meaning, lexicon.Select(x => x.Meaning));
                break;
            case ChooseWord:
                prompt = word.Meaning;
                (choices, correctIndex) = Options(word.Lemma, lexicon.Select(x => x.Lemma));
                break;
            case FillBlank:
                var cloze = Cloze(word.Context, word.Lemma) ?? Cloze(word.Entry?.Example, word.Lemma);
                if (cloze is null) return null;
                (prompt, expected) = cloze.Value;
                break;
            case Listen:
                if (!File.Exists(AudioPath(word.Lemma))) return null;
                (choices, correctIndex) = Options(word.Lemma, lexicon.Select(x => x.Lemma));
                break;
            case Rewrite:
                prompt = word.Meaning;
                expected = word.Lemma;
                break;
        }

        return new WordExercise
        {
            Id = Guid.NewGuid(), QuizId = quiz.Id, WordId = word.Id, Position = position,
            Choices = choices, CorrectIndex = correctIndex, Prompt = prompt, ExpectedText = expected,
        };
    }

    public static string AudioPath(string lemma) => Path.Combine(AppContext.BaseDirectory, "Vocabulary", "Media", $"{lemma}.mp3");

    public static string? Normalize(string? value)
    {
        if (value is null || value.Length > 120 || value.Any(c => char.IsControl(c) && !char.IsWhiteSpace(c)))
            return null;
        var words = value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return words.Length == 0 ? null : string.Join(' ', words).Normalize(NormalizationForm.FormC).ToLowerInvariant();
    }

    private static (string Prompt, string Expected)? Cloze(string? context, string lemma)
    {
        if (string.IsNullOrWhiteSpace(context) || context.Contains("____", StringComparison.Ordinal)) return null;
        var hits = VocabularyIndex.WordToken().Matches(context)
            .Where(match => VocabularyLexicon.LemmasByForm.GetValueOrDefault(match.Value) == lemma).Take(2).ToArray();
        if (hits.Length != 1) return null;
        var hit = hits[0];
        return (string.Concat(context.AsSpan(0, hit.Index), "_____", context.AsSpan(hit.Index + hit.Length)), hit.Value.ToLowerInvariant());
    }

    private static (string[] Choices, int CorrectIndex) Options(string answer, IEnumerable<string> otherValues)
    {
        var alternatives = otherValues.Where(value => value != answer).Distinct(StringComparer.Ordinal).ToArray();
        Random.Shared.Shuffle(alternatives);
        var options = alternatives.Take(3).Append(answer).ToArray();
        Random.Shared.Shuffle(options);
        return (options, Array.IndexOf(options, answer));
    }
}
