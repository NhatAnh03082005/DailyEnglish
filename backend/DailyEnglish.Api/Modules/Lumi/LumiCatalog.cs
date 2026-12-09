namespace DailyEnglish.Api.Modules.Lumi;

internal sealed record LumiStats(int Xp = 0, int MasteredWords = 0, int TargetsMet = 0, int PersonalRecords = 0)
{
    public bool Meets(LumiStats threshold) => Xp >= threshold.Xp && MasteredWords >= threshold.MasteredWords &&
        TargetsMet >= threshold.TargetsMet && PersonalRecords >= threshold.PersonalRecords;
}

internal sealed record LumiStage(int Level, string Name, LumiStats Requirements);
internal sealed record LumiItem(string Key, string Name, string Icon, LumiStats Requirements);
internal sealed record LumiSummary(LumiStage Stage, LumiStage? NextStage, LumiItem? EquippedItem);
internal sealed record LumiWardrobeItem(LumiItem Item, bool Unlocked);
internal sealed record LumiState(LumiSummary Summary, LumiStats Stats, IReadOnlyList<LumiStage> Stages, LumiWardrobeItem[] Wardrobe);

internal static class LumiCatalog
{
    public static readonly IReadOnlyList<LumiStage> Stages =
    [
        new(1, "Trứng", new()),
        new(2, "Sơ sinh", new(Xp: 20)),
        new(3, "Trưởng thành", new(Xp: 250, MasteredWords: 3)),
        new(4, "Học giả", new(Xp: 1000, MasteredWords: 10, TargetsMet: 5)),
        new(5, "Huyền thoại", new(Xp: 3160, MasteredWords: 25, TargetsMet: 10, PersonalRecords: 3)),
    ];

    public static readonly IReadOnlyList<LumiItem> Items =
    [
        new("notebook", "Sổ tay", "📓", new()),
        new("bow", "Nơ xanh", "🎀", new(Xp: 20)),
        new("glasses", "Kính tròn", "👓", new(Xp: 120, MasteredWords: 2)),
        new("headphones", "Tai nghe", "🎧", new(Xp: 250)),
        new("scarf", "Khăn quàng", "🧣", new(Xp: 350, MasteredWords: 3)),
        new("desk", "Bàn học", "🪑", new(Xp: 500, TargetsMet: 3)),
        new("scholar-cap", "Mũ học giả", "🎓", Stages[3].Requirements),
        new("star-badge", "Huy hiệu ngôi sao", "🌟", new(Xp: 1400, PersonalRecords: 1)),
        new("purple-cape", "Áo choàng tím", "🧥", new(Xp: 2200, MasteredWords: 15)),
        new("legend-staff", "Trượng huyền thoại", "✨", Stages[4].Requirements),
    ];

    public static LumiItem? FindItem(string? key) => Items.FirstOrDefault(item => item.Key == key);
}
