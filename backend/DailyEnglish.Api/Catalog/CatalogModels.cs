namespace DailyEnglish.Api.Catalog;

public sealed class PracticeTest
{
    public Guid Id { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required string Exam { get; init; }
    public int Part { get; init; }
    public string? Track { get; init; }
    public string? Skill { get; init; }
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
    public string? PublishedTitle { get; init; }
    public string? EtlContentHash { get; init; }
    public Guid? FullListeningClipId { get; init; }
    public DateTimeOffset? VocabularyIndexedAt { get; set; }
    public List<PracticePassage> Passages { get; init; } = [];
    public List<PracticeListeningClip> ListeningClips { get; init; } = [];
    public List<PracticeQuestion> Questions { get; init; } = [];
}

public sealed class PracticePassage
{
    public Guid Id { get; init; }
    public Guid PracticeTestVersionId { get; init; }
    public required string Title { get; init; }
    public required string[] Documents { get; init; }
    public string? TableLayout { get; init; }
}

public sealed class PracticeQuestion
{
    public Guid Id { get; init; }
    public Guid PracticeTestVersionId { get; init; }
    public Guid? PassageId { get; init; }
    public PracticePassage? Passage { get; init; }
    public Guid? ListeningClipId { get; init; }
    public PracticeListeningClip? ListeningClip { get; init; }
    public int Position { get; init; }
    public int? Part { get; init; }
    public required string Prompt { get; init; }
    public string? CorrectLabel { get; init; }
    public string? QuestionType { get; init; }
    public int? SourceGroup { get; init; }
    public string? SourceDirections { get; init; }
    public int? MaxWords { get; init; }
    public string[]? AcceptedAnswers { get; init; }
    public required string Explanation { get; init; }
    public string? VocabularyLemma { get; init; }
    public List<PracticeOption> Options { get; init; } = [];
}

public sealed class PracticeListeningClip
{
    public Guid Id { get; init; }
    public Guid PracticeTestVersionId { get; init; }
    public bool HasImage { get; init; }
    public string? Title { get; init; }
    public required string[] Transcript { get; init; }
    public string[]? AutomaticTranscript { get; init; }
}

public sealed class PracticeOption
{
    public Guid PracticeQuestionId { get; init; }
    public required string Label { get; init; }
    public required string Text { get; init; }
}
