using System.Text.Json;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class ToeicFullSeed
{
    public const string Slug = "toeic-listening-reading-local-sample";

    public static async Task<int> ApplyAsync(CatalogDbContext db, CancellationToken ct)
    {
        var versionId = Id(2);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(5050707)", ct);
        if (await db.PracticeTestVersions.AnyAsync(version => version.Id == versionId, ct))
        {
            await transaction.CommitAsync(ct);
            return 0;
        }

        var version = new PracticeTestVersion
        {
            Id = versionId, Number = 1, SuggestedMinutes = 120,
            PublishedAt = new DateTimeOffset(2026, 12, 9, 0, 0, 0, TimeSpan.Zero),
        };
        var media = ListeningSeed.AssetDirectory;
        var listening = await ReadGroups(Path.Combine(media, "toeic-full-listening.json"), ct);
        var reading = await ReadGroups(Path.Combine(media, "..", "toeic-full-reading.json"), ct);
        foreach (var group in listening.Concat(reading))
        {
            PracticeListeningClip? clip = null;
            if (group.ClipId is { } clipId)
            {
                if (!File.Exists(Path.Combine(media, $"{clipId:D}.mp3")) ||
                    group.HasImage && !File.Exists(Path.Combine(media, $"{clipId:D}.png")))
                    throw new InvalidOperationException($"Missing media for TOEIC sample clip {clipId}.");
                clip = new PracticeListeningClip
                {
                    Id = clipId, HasImage = group.HasImage, Title = group.Title,
                    Transcript = group.Lines!.Select(line => line.Speaker is null ? line.Text : $"{line.Speaker}: {line.Text}").ToArray(),
                };
                version.ListeningClips.Add(clip);
            }
            PracticePassage? passage = null;
            if (group.Documents is { } documents)
            {
                passage = new PracticePassage { Id = Id(500 + version.Passages.Count), Title = group.Title!, Documents = documents };
                version.Passages.Add(passage);
            }
            foreach (var question in group.Questions)
            {
                var position = version.Questions.Count + 1;
                version.Questions.Add(new PracticeQuestion
                {
                    Id = Id(100 + position), Position = position, Part = group.Part, Passage = passage, ListeningClip = clip,
                    Prompt = question.Prompt, CorrectLabel = question.Correct, Explanation = question.Explanation,
                    Options = question.Options.Select((text, index) => new PracticeOption
                    {
                        Label = ((char)('A' + index)).ToString(), Text = text,
                    }).ToList(),
                });
            }
        }
        int[] expected = [6, 25, 39, 30, 30, 16, 54];
        if (!version.Questions.GroupBy(question => question.Part).Select(group => group.Count()).SequenceEqual(expected))
            throw new InvalidOperationException("Invalid TOEIC sample distribution.");
        db.PracticeTests.Add(new PracticeTest
        {
            Id = Id(1), Exam = "toeic", Part = 0, Slug = Slug,
            Title = "TOEIC Listening & Reading · Đề mẫu DailyEnglish", Versions = [version],
        });
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return 1;
    }

    private static async Task<Group[]> ReadGroups(string path, CancellationToken ct)
    {
        await using var stream = File.OpenRead(path);
        return await JsonSerializer.DeserializeAsync<Group[]>(stream, JsonSerializerOptions.Web, ct)
            ?? throw new InvalidOperationException($"Missing sample data at {path}.");
    }

    private static Guid Id(int number) => Guid.Parse($"74b74140-77ef-45e8-8d9d-{number:000000000000}");

    private sealed record Group(int Part, string? Title, Guid? ClipId, bool HasImage, Line[]? Lines,
        string[]? Documents, Question[] Questions);
    private sealed record Line(string Text, string? Speaker);
    private sealed record Question(string Prompt, string Correct, string Explanation, string[] Options);
}
