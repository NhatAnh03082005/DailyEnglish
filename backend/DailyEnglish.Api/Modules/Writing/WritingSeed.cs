using System.Text.Json;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Writing;

internal static class WritingSeed
{
    public static async Task<int> ApplyAsync(CatalogDbContext db, CancellationToken ct)
    {
        WritingPrompt[] samples =
        [
            Prompt(1, "academic", 1, "Ways of commuting in Brookfield",
                "The table shows how commuters in Brookfield travelled to work in 2012, 2017 and 2022.",
                ["Summarise the information by selecting the main features.", "Make comparisons where relevant."],
                [
                    new("Xu hướng đi ô tô", ["car", "cars", "driving"]),
                    new("Thay đổi ở các phương tiện khác", ["bus", "cycling", "bicycle", "walking"]),
                    new("So sánh theo năm hoặc số liệu", ["2012", "2017", "2022", "percent", "percentage", "%"]),
                ],
                new("Share of commuters by mode of transport (%)", ["Mode", "2012", "2017", "2022"],
                    [["Car", "52", "46", "38"], ["Bus", "24", "25", "27"], ["Bicycle", "10", "14", "20"], ["Walking", "14", "15", "15"]])),
            Prompt(2, "academic", 2, "Public spaces or faster transport?",
                "Some people believe cities should spend more money on parks and public spaces. Others think improving public transport is more important.",
                ["Discuss both views and give your own opinion.", "Give reasons and include relevant examples."],
                [
                    new("Lập luận về công viên và không gian công cộng", ["park", "parks", "public space", "public spaces", "green space"]),
                    new("Lập luận về giao thông công cộng", ["public transport", "bus", "buses", "train", "trains", "transit"]),
                    new("Quan điểm hoặc ví dụ minh họa", ["i believe", "in my view", "in my opinion", "for example", "for instance"]),
                ]),
            Prompt(3, "general", 1, "Request a change to your training schedule",
                "You have booked an evening course at a local training centre. A change at work means you cannot attend the first two sessions.",
                ["Write a letter to the course coordinator.", "Explain why you cannot attend, ask about a different class, and suggest how you could catch up."],
                [
                    new("Lý do không thể tham dự", ["work", "shift", "schedule", "employer"]),
                    new("Đề nghị chuyển lớp", ["another class", "different class", "transfer", "switch", "alternative session"]),
                    new("Đề xuất học bù", ["catch up", "materials", "recording", "notes", "make up"]),
                ]),
            Prompt(4, "general", 2, "Learning practical skills at home",
                "More people now learn practical skills from online videos instead of attending classes in person.",
                ["Discuss the advantages and disadvantages of this trend.", "Give reasons and include relevant examples."],
                [
                    new("Lợi ích của việc tự học", ["flexible", "flexibility", "convenient", "convenience", "cost", "pace"]),
                    new("Hạn chế của việc học qua video", ["feedback", "isolation", "mistakes", "distraction", "supervision"]),
                    new("Ví dụ hoặc quan điểm", ["for example", "for instance", "in my view", "i believe"]),
                ]),
        ];

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(5050706)", ct);
        var ids = samples.Select(prompt => prompt.Id).ToArray();
        var existing = await db.Set<WritingPrompt>().Where(prompt => ids.Contains(prompt.Id)).Select(prompt => prompt.Id).ToListAsync(ct);
        var pending = samples.Where(prompt => !existing.Contains(prompt.Id)).ToArray();
        db.AddRange(pending);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return pending.Length;
    }

    private static WritingPrompt Prompt(int id, string track, int task, string title, string scenario, string[] instructions,
        WritingSignal[] signals, WritingTable? table = null) => new()
    {
        Id = Guid.Parse($"8d18b0d0-1537-4975-9ef8-9000000000{id:00}"),
        Track = track,
        Task = task,
        Title = title,
        Content = JsonSerializer.Serialize(new WritingPromptContent(scenario, instructions, table, signals), JsonSerializerOptions.Web),
    };
}
