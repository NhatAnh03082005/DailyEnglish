using System.Text.Json;
using System.Text.RegularExpressions;
using DailyEnglish.Api.Catalog;

namespace DailyEnglish.Api.Practice;

internal sealed partial record IeltsChoiceGroup(string Prompt, PracticeQuestion[] Questions, PracticeOption[] Options)
{
    public Guid Id => Questions[0].Id;

    // DOL imports already carry the group size and numbered slots in their published prompts.
    [GeneratedRegex(@"\r?\nChọn ([23]) đáp án theo thứ tự chữ cái\. Ô ([123])/\1\.$")]
    private static partial Regex SlotSuffix();

    public static IeltsChoiceGroup[] Find(Attempt attempt, PracticeQuestion[] selected)
    {
        if (attempt.TestVersion.PracticeTest.Exam != "ielts") return [];
        var positions = selected.Select(q => q.Id).ToHashSet();
        var questions = attempt.TestVersion.Questions.OrderBy(q => q.Position).ToArray();
        var groups = new List<IeltsChoiceGroup>();
        for (var index = 0; index < questions.Length; index++)
        {
            var start = questions[index];
            var suffix = SlotSuffix().Match(start.Prompt);
            if (!suffix.Success || suffix.Groups[2].Value != "1") continue;
            var size = int.Parse(suffix.Groups[1].Value);
            if (index + size > questions.Length) continue;
            var prompt = start.Prompt[..suffix.Index].TrimEnd();
            var options = start.Options.OrderBy(o => o.Label).ToArray();
            var slots = questions[index..(index + size)];
            if (slots.Select(q => q.CorrectLabel).Distinct().Count() != size ||
                !slots.Select((slot, i) => IsSlot(slot, i)).All(valid => valid)) continue;

            var included = slots.Where(q => positions.Contains(q.Id)).ToArray();
            if (included.Length != 0)
            {
                var excluded = slots.Where(q => !positions.Contains(q.Id)).Select(q => q.CorrectLabel).ToHashSet();
                groups.Add(new(prompt, included, options.Where(o => !excluded.Contains(o.Label)).ToArray()));
            }
            index += size - 1;

            bool IsSlot(PracticeQuestion slot, int offset)
            {
                var match = SlotSuffix().Match(slot.Prompt);
                return match.Success && match.Groups[1].Value == suffix.Groups[1].Value &&
                    int.Parse(match.Groups[2].Value) == offset + 1 && slot.Prompt[..match.Index].TrimEnd() == prompt &&
                    slot.Position == start.Position + offset && slot.Part == start.Part &&
                    slot.PassageId == start.PassageId && slot.ListeningClipId == start.ListeningClipId &&
                    slot.QuestionType == "multiple-choice" && options.Any(o => o.Label == slot.CorrectLabel) &&
                    slot.Options.OrderBy(o => o.Label).Select(o => (o.Label, o.Text)).SequenceEqual(options.Select(o => (o.Label, o.Text)));
            }
        }
        return groups.ToArray();
    }

    public static bool IsEncoded(string? answer) => answer?.StartsWith('[') == true;
    public static string Encode(IEnumerable<string> answers) => JsonSerializer.Serialize(answers.Order(StringComparer.Ordinal));

    public string? Validate(string answer)
    {
        if (answer.Length > 120) return null;
        try
        {
            var labels = JsonSerializer.Deserialize<string[]>(answer);
            return labels is not null && labels.Length <= Questions.Length && labels.Distinct().Count() == labels.Length &&
                labels.All(label => Options.Any(o => o.Label == label)) ? Encode(labels) : null;
        }
        catch (JsonException) { return null; }
    }

    public string[] Selected(IReadOnlyDictionary<Guid, string> stored)
    {
        var answer = stored.GetValueOrDefault(Id);
        if (IsEncoded(answer)) return JsonSerializer.Deserialize<string[]>(answer!)!;
        return Questions.Select(q => stored.GetValueOrDefault(q.Id))
            .Where(label => label is not null && Options.Any(o => o.Label == label)).Select(label => label!).Distinct().ToArray();
    }

    // Assign matches first so each distinct correct choice earns credit regardless of order.
    public static void Expand(IeltsChoiceGroup[] groups, Dictionary<Guid, string> answers)
    {
        foreach (var group in groups)
        {
            if (!IsEncoded(answers.GetValueOrDefault(group.Id))) continue;
            var choices = group.Selected(answers).ToHashSet(StringComparer.Ordinal);
            foreach (var question in group.Questions)
                answers[question.Id] = choices.Remove(question.CorrectLabel!) ? question.CorrectLabel! : "";
            using var unmatched = choices.Order(StringComparer.Ordinal).GetEnumerator();
            foreach (var question in group.Questions)
                if (answers[question.Id] == "" && unmatched.MoveNext()) answers[question.Id] = unmatched.Current;
        }
    }
}
