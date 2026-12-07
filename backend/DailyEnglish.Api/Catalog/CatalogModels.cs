namespace DailyEnglish.Api.Catalog;

public sealed class PracticeTest
{
    public Guid Id { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required string Exam { get; init; }
    public int Part { get; init; }
    public List<PracticeTestVersion> Versions { get; init; } = [];
}

public sealed class PracticeTestVersion
{
    public Guid Id { get; init; }
    public Guid PracticeTestId { get; init; }
    public PracticeTest PracticeTest { get; init; } = null!;
    public int Number { get; init; }
    public int SuggestedMinutes { get; init; }
    public DateTimeOffset? PublishedAt { get; init; }
    public List<PracticeQuestion> Questions { get; init; } = [];
}

public sealed class PracticeQuestion
{
    public Guid Id { get; init; }
    public Guid PracticeTestVersionId { get; init; }
    public int Position { get; init; }
    public required string Prompt { get; init; }
    public required string CorrectLabel { get; init; }
    public required string Explanation { get; init; }
    public string? VocabularyLemma { get; init; }
    public List<PracticeOption> Options { get; init; } = [];
}

public sealed class PracticeOption
{
    public Guid PracticeQuestionId { get; init; }
    public required string Label { get; init; }
    public required string Text { get; init; }
}
