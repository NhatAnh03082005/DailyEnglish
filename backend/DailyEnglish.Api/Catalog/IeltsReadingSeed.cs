using System.Text.Json;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class IeltsReadingSeed
{
    public static async Task<int> ApplyAsync(CatalogDbContext db, CancellationToken ct)
    {
        await using var stream = File.OpenRead(Path.Combine(AppContext.BaseDirectory, "Catalog", "Media", "IeltsReading", "samples.json"));
        var samples = await JsonSerializer.DeserializeAsync<Sample[]>(stream, JsonSerializerOptions.Web, ct)
            ?? throw new InvalidOperationException("IELTS Reading samples are missing.");
        if (samples.Length != 2 || !samples.Select(s => s.Track).ToHashSet().SetEquals(["academic", "general"]) ||
            samples.Any(s => s.Sections.Length != 3 || s.Sections.Sum(section => section.Questions.Length) != 40))
            throw new InvalidOperationException("Expected one Academic and one General Reading sample of 40 questions.");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(5050704)", ct);
        var tests = samples.SelectMany(sample => Enumerable.Range(0, 4).Select(part => BuildTest(sample, part))).ToArray();
        var ids = tests.Select(test => test.Versions.Single().Id).ToArray();
        var existing = await db.PracticeTestVersions.Where(version => ids.Contains(version.Id)).Select(version => version.Id).ToListAsync(ct);
        var pending = tests.Where(test => !existing.Contains(test.Versions.Single().Id)).ToArray();
        db.PracticeTests.AddRange(pending);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return pending.Length;
    }

    private static PracticeTest BuildTest(Sample sample, int part)
    {
        var selected = part == 0 ? sample.Sections : [sample.Sections[part - 1]];
        var label = sample.Track == "academic" ? "Academic" : "General Training";
        var passages = new List<PracticePassage>();
        var questions = new List<PracticeQuestion>();
        foreach (var section in selected)
        {
            var sectionNumber = part == 0 ? passages.Count + 1 : part;
            var passage = new PracticePassage
            {
                Id = Id(sample.Track, part, 10 + sectionNumber),
                Title = $"{(sample.Track == "academic" ? "Passage" : "Section")} {sectionNumber} · {section.Title}",
                Documents = section.Documents,
            };
            passages.Add(passage);
            foreach (var question in section.Questions)
                questions.Add(BuildQuestion(sample.Track, part, questions.Count + 1, passage, question));
        }

        return new()
        {
            Id = Id(sample.Track, part, 1),
            Exam = "ielts",
            Track = sample.Track,
            Part = part,
            Slug = $"ielts-reading-{sample.Track}-{part}-sample",
            Title = part == 0 ? $"IELTS Reading · {label} · Bài luyện 40 câu" : $"IELTS {label} · {passages[0].Title}",
            Versions =
            [
                new()
                {
                    Id = Id(sample.Track, part, 2),
                    Number = 1,
                    SuggestedMinutes = part == 0 ? 60 : 20,
                    PublishedAt = new DateTimeOffset(2026, 12, 9, 0, 0, 0, TimeSpan.Zero),
                    Passages = passages,
                    Questions = questions,
                },
            ],
        };
    }

    private static PracticeQuestion BuildQuestion(string track, int part, int position, PracticePassage passage, Question question)
    {
        string[] options = question.Type == "true-false-not-given" ? ["True", "False", "Not Given"] : question.Options ?? [];
        if (question.Type == "completion"
            ? question.MaxWords is null or < 1 or > 5 || question.Accepted is not { Length: > 0 } || options.Length != 0
            : options.Length is < 2 or > 8 || question.Correct is not { Length: 1 } ||
                question.Correct[0] < 'A' || question.Correct[0] >= 'A' + options.Length)
            throw new InvalidOperationException($"Invalid IELTS question: {passage.Title}, question {position}.");

        return new()
        {
            Id = Id(track, part, 100 + position),
            Position = position,
            Passage = passage,
            Prompt = question.Prompt,
            QuestionType = question.Type,
            CorrectLabel = question.Correct,
            MaxWords = question.MaxWords,
            AcceptedAnswers = question.Accepted,
            Explanation = question.Explanation,
            Options = options.Select((text, index) => new PracticeOption
            {
                Label = ((char)('A' + index)).ToString(),
                Text = text,
            }).ToList(),
        };
    }

    private static Guid Id(string track, int part, int position) =>
        Guid.Parse($"8a17b0d0-1537-4975-9ef8-{(track == "academic" ? 1 : 2)}{part}{position:0000000000}");

    private sealed record Sample(string Track, Section[] Sections);
    private sealed record Section(string Title, string[] Documents, Question[] Questions);
    private sealed record Question(string Type, string Prompt, string? Correct, string Explanation,
        string[]? Options, int? MaxWords, string[]? Accepted);
}
