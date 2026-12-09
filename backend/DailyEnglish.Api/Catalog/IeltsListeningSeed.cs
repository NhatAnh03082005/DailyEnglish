using System.Text.Json;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class IeltsListeningSeed
{
    public static async Task<int> ApplyAsync(CatalogDbContext db, CancellationToken ct)
    {
        await using var manifest = File.OpenRead(Path.Combine(ListeningSeed.AssetDirectory, "ielts-samples.json"));
        var sections = await JsonSerializer.DeserializeAsync<Section[]>(manifest, JsonSerializerOptions.Web, ct);
        if (sections is not { Length: 4 } || sections.Any(section => section.Questions.Length != 10 ||
            !File.Exists(Path.Combine(ListeningSeed.AssetDirectory, $"{section.ClipId:D}.mp3"))) ||
            sections.Select(section => section.ClipId).Distinct().Count() != 4)
            throw new InvalidOperationException("Expected four distinct IELTS Listening clips with ten questions each.");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(5050705)", ct);
        var tests = Enumerable.Range(0, 5).Select(part => BuildTest(sections, part)).ToArray();
        var ids = tests.Select(test => test.Versions.Single().Id).ToArray();
        var existing = await db.PracticeTestVersions.Where(version => ids.Contains(version.Id)).Select(version => version.Id).ToListAsync(ct);
        var pending = tests.Where(test => !existing.Contains(test.Versions.Single().Id)).ToArray();
        db.PracticeTests.AddRange(pending);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return pending.Length;
    }

    private static PracticeTest BuildTest(Section[] sections, int part)
    {
        var clips = new List<PracticeListeningClip>();
        var questions = new List<PracticeQuestion>();
        foreach (var (section, index) in sections.Select((section, index) => (section, index)))
        {
            if (part != 0 && part != index + 1) continue;
            var clip = new PracticeListeningClip
            {
                Id = section.ClipId,
                Title = $"Part {index + 1} · {section.Title}",
                Transcript = section.Lines.Select(line => line.Speaker is { } speaker ? $"{speaker}: {line.Text}" : line.Text).ToArray(),
            };
            clips.Add(clip);
            foreach (var question in section.Questions)
                questions.Add(BuildQuestion(part, questions.Count + 1, clip, question));
        }

        return new()
        {
            Id = Id(part, 1),
            Exam = "ielts",
            Skill = "listening",
            Part = part,
            Slug = $"ielts-listening-{part}-sample",
            Title = part == 0 ? "IELTS Listening · Bài luyện 40 câu" : $"IELTS Listening · {clips[0].Title}",
            Versions =
            [
                new()
                {
                    Id = Id(part, 2),
                    Number = 1,
                    SuggestedMinutes = part == 0 ? 30 : 8,
                    PublishedAt = new DateTimeOffset(2026, 12, 9, 0, 0, 0, TimeSpan.Zero),
                    ListeningClips = clips,
                    Questions = questions,
                },
            ],
        };
    }

    private static PracticeQuestion BuildQuestion(int part, int position, PracticeListeningClip clip, Question question)
    {
        var options = question.Options ?? [];
        if (AnswerRules.IsCompletion(question.Type)
            ? question.MaxWords is null or < 1 or > 5 || question.Accepted is not { Length: > 0 } || options.Length != 0
            : options.Length is < 2 or > 8 || question.Correct is not { Length: 1 } ||
                question.Correct[0] < 'A' || question.Correct[0] >= 'A' + options.Length)
            throw new InvalidOperationException($"Invalid IELTS question: {clip.Title}, question {position}.");

        return new()
        {
            Id = Id(part, 100 + position),
            Position = position,
            ListeningClip = clip,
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

    private static Guid Id(int part, int position) => Guid.Parse($"8c18b0d0-1537-4975-9ef8-{part}{position:00000000000}");

    private sealed record Section(Guid ClipId, string Title, Line[] Lines, Question[] Questions);
    private sealed record Line(string? Speaker, string Text);
    private sealed record Question(string Type, string Prompt, string? Correct, string Explanation,
        string[]? Options, int? MaxWords, string[]? Accepted);
}
