using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class PartFiveSeed
{
    private static readonly Guid TestId = new("5b18b0d0-1537-4975-9ef8-500000000001");
    private static readonly Guid VersionId = new("5b18b0d0-1537-4975-9ef8-500000000011");

    public static async Task<bool> ApplyAsync(CatalogDbContext database, CancellationToken cancellationToken)
    {
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        // Serialize seed runs so a second invocation checks for the version after the first commits.
        await database.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(5050701)", cancellationToken);

        if (await database.PracticeTestVersions.AnyAsync(version => version.Id == VersionId, cancellationToken))
        {
            await transaction.CommitAsync(cancellationToken);
            return false;
        }

        database.PracticeTests.Add(new PracticeTest
        {
            Id = TestId,
            Slug = "toeic-part-5-office-operations-sample",
            Title = "TOEIC Part 5 · Office Operations",
            Exam = "toeic",
            Part = 5,
            Versions =
            [
                new PracticeTestVersion
                {
                    Id = VersionId,
                    Number = 1,
                    SuggestedMinutes = 5,
                    PublishedAt = new DateTimeOffset(2026, 12, 7, 0, 0, 0, TimeSpan.Zero),
                    Questions =
                    [
                        Question(1, "All visitors must _____ at the reception desk before entering the office.", "A",
                            "Sau động từ khuyết thiếu ‘must’, dùng động từ nguyên mẫu ‘register’.", "register",
                            ["register", "registered", "registration", "registering"]),
                        Question(2, "The team will review the revised schedule _____ Monday morning.", "B",
                            "Dùng ‘on’ khi chỉ một ngày cụ thể, chẳng hạn ‘on Monday morning’.", "revised",
                            ["at", "on", "for", "since"]),
                        Question(3, "The office coordinator is responsible for _____ the monthly report.", "C",
                            "Sau giới từ ‘for’ trong ‘responsible for’, dùng động từ dạng ‘-ing’.", "coordinator",
                            ["prepared", "prepare", "preparing", "preparation"]),
                        Question(4, "Refund requests are processed _____ five business days.", "D",
                            "‘Within’ cho biết yêu cầu được xử lý trong thời hạn tối đa năm ngày làm việc.", "refund",
                            ["despite", "among", "unless", "within"]),
                        Question(5, "Your reservation will be confirmed _____ we receive the deposit.", "A",
                            "‘Once’ nối hai mệnh đề và nghĩa là ‘ngay khi’ trong ngữ cảnh này.", "deposit",
                            ["once", "during", "despite", "through"]),
                    ],
                },
            ],
        });

        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }

    private static PracticeQuestion Question(
        int position, string prompt, string correctLabel, string explanation, string lemma, string[] choices) => new()
    {
        Id = Guid.Parse($"5b18b0d0-1537-4975-9ef8-5000000001{position:00}"),
        Position = position,
        Prompt = prompt,
        CorrectLabel = correctLabel,
        Explanation = explanation,
        VocabularyLemma = lemma,
        Options = choices.Select((text, index) => new PracticeOption
        {
            Label = ((char)('A' + index)).ToString(),
            Text = text,
        }).ToList(),
    };
}
