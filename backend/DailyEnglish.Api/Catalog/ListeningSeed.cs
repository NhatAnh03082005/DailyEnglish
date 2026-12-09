using System.Text.Json;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class ListeningSeed
{
    internal static string AssetDirectory => Path.Combine(AppContext.BaseDirectory, "Catalog", "Media", "Listening");

    public static async Task<int> ApplyAsync(CatalogDbContext db, CancellationToken ct)
    {
        await using var stream = File.OpenRead(Path.Combine(AssetDirectory, "samples.json"));
        var samples = await JsonSerializer.DeserializeAsync<Sample[]>(stream, JsonSerializerOptions.Web, ct)
            ?? throw new InvalidOperationException("Listening samples are missing.");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(5050703)", ct);
        var tests = samples.Select(BuildTest).ToArray();
        var ids = tests.Select(test => test.Versions.Single().Id).ToArray();
        var existing = await db.PracticeTestVersions.Where(version => ids.Contains(version.Id)).Select(version => version.Id).ToListAsync(ct);
        var pending = tests.Where(test => !existing.Contains(test.Versions.Single().Id)).ToArray();
        db.PracticeTests.AddRange(pending);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return pending.Length;
    }

    private static PracticeTest BuildTest(Sample sample)
    {
        if (!File.Exists(Path.Combine(AssetDirectory, $"{sample.ClipId:D}.mp3")) ||
            sample.HasImage && !File.Exists(Path.Combine(AssetDirectory, $"{sample.ClipId:D}.png")))
            throw new InvalidOperationException($"Media is missing for Listening Part {sample.Part}.");

        var clip = new PracticeListeningClip
        {
            Id = sample.ClipId,
            HasImage = sample.HasImage,
            Transcript = sample.Lines.Select(line => line.Speaker is { } speaker ? $"{speaker}: {line.Text}" : line.Text).ToArray(),
        };
        return new()
        {
            Id = Id(sample.Part, 1),
            Exam = "toeic",
            Part = sample.Part,
            Slug = $"toeic-part-{sample.Part}-{sample.Slug}-sample",
            Title = $"TOEIC Part {sample.Part} · {sample.Title}",
            Versions =
            [
                new()
                {
                    Id = Id(sample.Part, 2),
                    Number = 1,
                    SuggestedMinutes = sample.Minutes,
                    PublishedAt = new DateTimeOffset(2026, 12, 9, 0, 0, 0, TimeSpan.Zero),
                    ListeningClips = [clip],
                    Questions = sample.Questions.Select((question, index) => BuildQuestion(sample, question, clip, index + 1)).ToList(),
                },
            ],
        };
    }

    private static PracticeQuestion BuildQuestion(Sample sample, Question question, PracticeListeningClip clip, int position)
    {
        var choices = question.Options ?? sample.Lines.TakeLast(sample.Part == 2 ? 3 : 4)
            .Select((line, index) => line.Text.StartsWith($"{(char)('A' + index)}. ", StringComparison.Ordinal)
                ? line.Text[3..] : throw new InvalidOperationException("Listening choice is missing its spoken label.")).ToArray();

        if (choices.Length != (sample.Part == 2 ? 3 : 4) ||
            question.Correct.Length != 1 || question.Correct[0] < 'A' || question.Correct[0] >= 'A' + choices.Length)
            throw new InvalidOperationException($"Invalid choices for Listening Part {sample.Part}, question {position}.");

        return new()
        {
            Id = Id(sample.Part, 100 + position),
            Position = position,
            ListeningClip = clip,
            Prompt = question.Prompt,
            CorrectLabel = question.Correct,
            Explanation = question.Explanation,
            Options = choices.Select((text, index) => new PracticeOption
            {
                Label = ((char)('A' + index)).ToString(),
                Text = text,
            }).ToList(),
        };
    }

    private static Guid Id(int part, int position) => Guid.Parse($"5b18b0d0-1537-4975-9ef8-{part}{position:00000000000}");

    private sealed record Sample(int Part, string Title, string Slug, int Minutes, Guid ClipId, bool HasImage, Line[] Lines, Question[] Questions);
    private sealed record Line(string? Speaker, string Text);
    private sealed record Question(string Prompt, string Correct, string Explanation, string[]? Options);
}
