using System.Text;
using DailyEnglish.Api.Catalog;

namespace DailyEnglish.Api.Practice;

internal static class AnswerRules
{
    public static bool IsCompletion(string? type) => type is "completion" or "form-completion" or "note-completion";

    public static string? Validate(PracticeQuestion question, string? value, bool allowClear = false)
    {
        if (value is null || value.Length > 120) return null;
        if (allowClear && value.Length == 0) return value;
        if (!IsCompletion(question.QuestionType))
            return question.Options.Any(option => option.Label == value) ? value : null;

        if (value.Any(c => char.IsControl(c) && !char.IsWhiteSpace(c))) return null;
        var words = value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return words.Length <= question.MaxWords ? string.Join(' ', words).Normalize(NormalizationForm.FormC) : null;
    }

    public static bool IsCorrect(PracticeQuestion question, string? answer) =>
        !string.IsNullOrEmpty(answer) && (IsCompletion(question.QuestionType)
            ? question.AcceptedAnswers!.Contains(answer, StringComparer.OrdinalIgnoreCase)
            : answer == question.CorrectLabel);
}
