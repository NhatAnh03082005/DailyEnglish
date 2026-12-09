using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Catalog;

internal static class ReadingPassageSeed
{
    public static async Task<int> ApplyAsync(CatalogDbContext db, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(5050702)", ct);
        var samples = new[] { PartSix(), PartSeven() };
        var versionIds = samples.Select(test => test.Versions.Single().Id).ToArray();
        var existing = await db.PracticeTestVersions.Where(v => versionIds.Contains(v.Id)).Select(v => v.Id).ToListAsync(ct);
        var pending = samples.Where(test => !existing.Contains(test.Versions.Single().Id)).ToArray();
        db.PracticeTests.AddRange(pending);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return pending.Length;
    }

    private static PracticeTest PartSix()
    {
        var notice = Passage(6, 1, "Notice · New parcel pickup process",
            """
            Starting Monday, all parcels delivered to the office will be stored in the mailroom. Staff will receive an email _____ [1] a parcel is ready for pickup.

            To collect a parcel, bring your employee badge and sign the pickup log. The mailroom is open from 9 a.m. to 5 p.m. on weekdays. It is _____ [2] on public holidays.

            Parcels left unclaimed for more than five business days will be returned to the sender. _____ [3] If you cannot collect a delivery in person, you may nominate a colleague by sending us an email in advance. Please include your colleague's name so we can confirm their _____ [4] at the counter.
            """);
        return Sample(6, "parcel-pickup", "Parcel Pickup", 5, [notice],
        [
            Question(6, 1, notice, "Choose the best word for blank [1].", "B", "‘When’ giới thiệu thời điểm nhân viên nhận email.",
                ["during", "when", "despite", "until"]),
            Question(6, 2, notice, "Choose the best word for blank [2].", "D", "Thông báo nêu phòng thư tín mở vào ngày thường và đóng cửa vào ngày lễ.",
                ["late", "available", "nearby", "closed"]),
            Question(6, 3, notice, "Which sentence best fits blank [3]?", "A", "Câu này nối hạn nhận hàng với phương án nhờ đồng nghiệp nhận thay.",
                ["Please plan to collect your parcels before this deadline.", "The cafeteria offers free coffee on Fridays.",
                 "New parcels are delivered without labels.", "Always leave your employee badge at home."]),
            Question(6, 4, notice, "Choose the best word for blank [4].", "C", "Tên đồng nghiệp được dùng để xác nhận danh tính tại quầy.",
                ["schedule", "location", "identity", "payment"]),
        ]);
    }

    private static PracticeTest PartSeven()
    {
        var notice = Passage(7, 1, "Single passage · Training room maintenance",
            """
            The training room on the second floor will be closed on Tuesday, September 8, for projector maintenance.
            The 10 a.m. safety workshop will take place in Meeting Room 4 on the ground floor at the original time.
            Employees who cannot attend should contact the training office by Monday afternoon to request a seat at Thursday's session.
            """);
        var booking = Passage(7, 2, "Multiple passages · Greenway delivery",
            """
            Quote · Greenway Office Supplies

            Order G-105: 20 desk lamps at $18 each. Delivery is free for orders over $300.
            The warehouse can deliver on Wednesday or Friday. Confirm your preferred date by noon on Monday.
            """,
            """
            Email · From: Nora Chen, Riverside Design

            Thank you for the quote. Please book the Friday delivery because our reception desk is closed on Wednesday.
            Use the loading entrance on Alder Street. Our facilities manager, Luis Ortega, will be available there after 2 p.m.
            """,
            """
            Dispatch confirmation · Order G-105

            Delivery is scheduled for Friday between 2:30 and 4 p.m. at the Alder Street entrance.
            The driver will call Luis Ortega 30 minutes before arrival. Delivery fee: $0.
            """);
        return Sample(7, "workplace-messages", "Workplace Messages", 8, [notice, booking],
        [
            Question(7, 1, notice, "Where will the Tuesday safety workshop be held?", "C", "Thông báo chuyển buổi học sang Meeting Room 4.",
                ["At the training office", "In the second-floor training room", "In Meeting Room 4", "At the projector service center"]),
            Question(7, 2, notice, "What should employees do if they cannot attend on Tuesday?", "A", "Nhân viên cần liên hệ phòng đào tạo trước chiều thứ Hai để xin chỗ vào thứ Năm.",
                ["Request a seat for Thursday.", "Call the projector technician.", "Go to Meeting Room 4 on Monday.", "Attend the workshop online."]),
            Question(7, 3, booking, "Why was Friday chosen for the delivery?", "D", "Nora viết rằng quầy tiếp tân đóng cửa vào thứ Tư.",
                ["Greenway was out of stock.", "The lamps were cheaper on Friday.", "Luis was traveling on Thursday.", "The reception desk is closed on Wednesday."]),
            Question(7, 4, booking, "Why is there no delivery fee for order G-105?", "B", "Báo giá ghi miễn phí giao hàng cho đơn trên $300. 20 đèn × $18 = $360.",
                ["The shipment was delayed.", "The order total exceeds $300.", "The customer requested pickup.", "The lamps were ordered on a Friday."]),
            Question(7, 5, booking, "Who will receive a call before the driver arrives?", "C", "Xác nhận giao hàng nêu tài xế sẽ gọi Luis Ortega trước 30 phút.",
                ["Nora Chen", "A receptionist", "Luis Ortega", "A Greenway warehouse manager"]),
        ]);
    }

    private static PracticeTest Sample(int part, string slug, string title, int minutes,
        List<PracticePassage> passages, List<PracticeQuestion> questions) => new()
    {
        Id = Id(part, 1),
        Slug = $"toeic-part-{part}-{slug}-sample",
        Title = $"TOEIC Part {part} · {title}",
        Exam = "toeic",
        Part = part,
        Versions =
        [
            new()
            {
                Id = Id(part, 2),
                Number = 1,
                SuggestedMinutes = minutes,
                PublishedAt = new DateTimeOffset(2026, 12, 9, 0, 0, 0, TimeSpan.Zero),
                Passages = passages,
                Questions = questions,
            },
        ],
    };

    private static PracticePassage Passage(int part, int position, string title, params string[] documents) => new()
    {
        Id = Id(part, 10 + position),
        Title = title,
        Documents = documents,
    };

    private static PracticeQuestion Question(int part, int position, PracticePassage passage,
        string prompt, string correct, string explanation, string[] options) => new()
    {
        Id = Id(part, 100 + position),
        Position = position,
        Passage = passage,
        Prompt = prompt,
        CorrectLabel = correct,
        Explanation = explanation,
        Options = options.Select((text, index) => new PracticeOption
        {
            Label = ((char)('A' + index)).ToString(),
            Text = text,
        }).ToList(),
    };

    private static Guid Id(int part, int position) => Guid.Parse($"5b18b0d0-1537-4975-9ef8-{part}{position:00000000000}");
}
