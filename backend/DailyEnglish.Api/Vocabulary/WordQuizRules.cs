using System.Text;
using System.Text.RegularExpressions;

namespace DailyEnglish.Api.Vocabulary;

internal static class WordQuizRules
{
    public const string ChooseMeaning = "choose-meaning";
    public const string ChooseWord = "choose-word";
    public const string FillBlank = "fill-blank";
    public const string Listen = "listen";
    public const string Rewrite = "rewrite";

    public static bool IsMode(string mode) => mode is ChooseMeaning or ChooseWord or FillBlank or Listen or Rewrite;

    private static readonly Dictionary<string, string[]> ContextForms = new(StringComparer.Ordinal)
    {
        ["book a room"] = ["booked a room", "booking a room"],
        ["cover the cost"] = ["covers the cost", "covered the cost"],
        ["display shelf"] = ["display shelves"],
        ["hold the line"] = ["held the line"],
        ["interview candidate"] = ["interviewing candidates"],
        ["leave a message"] = ["left a message", "leaving a message"],
        ["make a reservation"] = ["made a reservation", "making a reservation"],
        ["pay in advance"] = ["paid in advance"],
        ["place an order"] = ["placed an order", "placing an order"],
        ["schedule an appointment"] = ["scheduled an appointment", "scheduling an appointment"],
        ["submit an application"] = ["submitted an application"],
        ["take effect"] = ["takes effect", "took effect"],
        ["take place"] = ["takes place", "took place"],
        ["take time off"] = ["taking time off", "took time off"],
        ["update a schedule"] = ["updated the schedule"],
        ["walk through"] = ["walk you through", "walk them through"],
        ["work from home"] = ["working from home", "worked from home"],
    };

    private static readonly HashSet<string> Particles = ["up", "out", "back", "in", "off", "through"];

    public static bool CanPractice(string mode, VocabularyOccurrence word) => mode switch
    {
        FillBlank => Cloze(word.Context, word.EntryLemma, true) is not null || Cloze(word.Entry.Example, word.EntryLemma, true) is not null,
        Listen => HasAudio(word.EntryLemma),
        _ => true,
    };

    public static WordExercise? Build(WordQuiz quiz, LearnerWord word, int position, IReadOnlyList<VocabularyEntry> lexicon,
        VocabularyOccurrence? source = null)
    {
        string[] choices = [];
        int correctIndex = -1;
        string? prompt = null;
        string? expected = null;
        var meaning = (source ?? word.SourceOccurrence)?.ContextMeaning ?? source?.Entry.Meaning ?? word.Meaning;
        switch (quiz.Mode)
        {
            case ChooseMeaning:
                (choices, correctIndex) = Options(meaning, lexicon.Select(x => x.Meaning));
                break;
            case ChooseWord:
                prompt = meaning;
                (choices, correctIndex) = Options(word.Lemma, lexicon.Select(x => x.Lemma));
                break;
            case FillBlank:
                var flexibleForms = word.Exam == "toeic" || source is not null || word.SourceOccurrenceId is not null;
                var cloze = Cloze(source?.Context ?? word.Context, word.Lemma, flexibleForms)
                    ?? Cloze(source?.Entry.Example ?? word.Entry?.Example, word.Lemma, flexibleForms);
                if (cloze is null) return null;
                (prompt, expected) = cloze.Value;
                break;
            case Listen:
                if (!HasAudio(word.Lemma)) return null;
                (choices, correctIndex) = Options(word.Lemma, lexicon.Select(x => x.Lemma));
                break;
            case Rewrite:
                prompt = meaning;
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

    public static bool HasAudio(string lemma) => lemma.Length is > 0 and <= 100 &&
        lemma.All(c => char.IsAsciiLetterLower(c) || c is ' ' or '-') && File.Exists(AudioPath(lemma));

    public static string? Normalize(string? value)
    {
        if (value is null || value.Length > 120 || value.Any(c => char.IsControl(c) && !char.IsWhiteSpace(c)))
            return null;
        var words = value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return words.Length == 0 ? null : string.Join(' ', words).Normalize(NormalizationForm.FormC).ToLowerInvariant();
    }

    public static string NormalizeCloze(string answer) => string.Join(' ', VocabularyIndex.WordToken().Matches(answer)
        .Select(word => word.Value.ToLowerInvariant()));

    private static (string Prompt, string Expected)? Cloze(string? context, string lemma, bool flexibleForms)
    {
        if (string.IsNullOrWhiteSpace(context) || context.Contains("____", StringComparison.Ordinal)) return null;
        var hits = VocabularyIndex.WordToken().Matches(context)
            .Where(match => VocabularyLexicon.LemmasByForm.GetValueOrDefault(match.Value) == lemma).Take(2).ToArray();
        if (!flexibleForms)
            return hits.Length == 1 ? (context[..hits[0].Index] + "_____" + context[(hits[0].Index + hits[0].Length)..],
                hits[0].Value.ToLowerInvariant()) : null;

        var parts = VocabularyIndex.WordToken().Matches(lemma).Select(word => word.Value).ToArray();
        if (parts.Length == 0) return null;
        var forms = Inflect(parts[^1]).Select(last => string.Join(' ', parts[..^1].Append(last))).ToList();
        if (parts.Length == 2 && Particles.Contains(parts[1]))
            forms.AddRange(Inflect(parts[0]).Select(first => $"{first} {parts[1]}"));
        if (ContextForms.TryGetValue(lemma, out var extra)) forms.AddRange(extra);
        forms.AddRange(hits.Select(hit => hit.Value));
        var alternatives = forms.Distinct(StringComparer.Ordinal).OrderByDescending(form => form.Length)
            .Select(form => string.Join(@"[\s-]+", form.Split(' ').Select(Regex.Escape)));
        var matches = Regex.Matches(context, $@"(?<![\p{{L}}\p{{N}}])(?:{string.Join('|', alternatives)})(?![\p{{L}}\p{{N}}])",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        if (matches.Count == 0) return null;
        var answer = NormalizeCloze(matches[0].Value);
        var otherForm = matches.FirstOrDefault(match => NormalizeCloze(match.Value) != answer);
        if (otherForm is not null)
        {
            // Keep the first clause when a later one would reveal a different form of the answer.
            var end = matches[0].Index + matches[0].Length;
            var boundary = context.IndexOfAny([',', ';', ':', '.', '?', '!', '\n'], end, otherForm.Index - end);
            return boundary < 0 ? null : Cloze(context[..(boundary + 1)], lemma, flexibleForms);
        }
        var prompt = new StringBuilder(context);
        foreach (var match in matches.Reverse()) prompt.Remove(match.Index, match.Length).Insert(match.Index, "_____");
        return (prompt.ToString(), matches[0].Value.ToLowerInvariant());
    }

    private static IEnumerable<string> Inflect(string word)
    {
        yield return word;
        yield return word + "s";
        yield return word + "es";
        yield return word + "ed";
        yield return word + "ing";
        if (word.EndsWith('e'))
        {
            yield return word + "d";
            yield return word[..^1] + "ing";
        }
        if (word.EndsWith('y') && word.Length > 1)
        {
            yield return word[..^1] + "ies";
            yield return word[..^1] + "ied";
        }
        if (word.Length >= 4 && "bdgmnprt".Contains(word[^1]) && "aeiou".Contains(word[^2]) && !"aeiou".Contains(word[^3]))
        {
            yield return word + word[^1] + "ed";
            yield return word + word[^1] + "ing";
        }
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
