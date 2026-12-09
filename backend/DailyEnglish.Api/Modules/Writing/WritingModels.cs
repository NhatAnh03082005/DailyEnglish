using System.Text.Json;
using DailyEnglish.Api.Auth;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Writing;

internal sealed class WritingPrompt
{
    public Guid Id { get; init; }
    public required string Track { get; init; }
    public int Task { get; init; }
    public required string Title { get; init; }
    public required string Content { get; init; }
    public int MinimumWords => Task == 1 ? 150 : 250;
    public int SuggestedMinutes => Task == 1 ? 20 : 40;
}

internal sealed class WritingAttempt
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public Guid PromptId { get; init; }
    public WritingPrompt Prompt { get; init; } = null!;
    public string Essay { get; set; } = "";
    public int Revision { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? SubmittedAt { get; set; }
    public string? Feedback { get; set; }
}

internal sealed record WritingTable(string Caption, string[] Columns, string[][] Rows);
internal sealed record WritingSignal(string Label, string[] Terms);
internal sealed record WritingPromptContent(string Scenario, string[] Instructions, WritingTable? Table, WritingSignal[] Signals)
{
    public static WritingPromptContent Read(WritingPrompt prompt) =>
        JsonSerializer.Deserialize<WritingPromptContent>(prompt.Content, JsonSerializerOptions.Web)!;
}

internal sealed record WritingPromptSummary(Guid Id, string Track, int Task, string Title, int MinimumWords,
    int SuggestedMinutes, Guid? ActiveAttemptId, Guid? LatestAttemptId);
internal sealed record WritingTaskDetail(Guid Id, string Track, int Task, string Title, int MinimumWords, int SuggestedMinutes,
    string Scenario, string[] Instructions, WritingTable? Table);
internal sealed record WritingCriterion(string Name, decimal Estimate, string Observation, string NextStep);
internal sealed record WritingFeedback(decimal EstimatedBand, int WordCount, string Method, WritingCriterion[] Criteria);
internal sealed record WritingSnapshot(Guid Id, WritingTaskDetail Prompt, string Essay, int Revision,
    DateTimeOffset UpdatedAt, DateTimeOffset? SubmittedAt, WritingFeedback? Feedback);
internal sealed record StartWriting(Guid PromptId);
internal sealed record SaveWriting(string? Essay, int Revision);
internal sealed record SubmitWriting(int Revision);
internal sealed record WritingProblem(string Code, string Message);
internal sealed record WritingConflict(string Code, string Message, WritingSnapshot Current);

internal static class WritingMapping
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<WritingPrompt>(entry =>
        {
            entry.ToTable("writing_prompts", table =>
            {
                table.HasCheckConstraint("ck_writing_prompt_track", "\"Track\" IN ('academic', 'general')");
                table.HasCheckConstraint("ck_writing_prompt_task", "\"Task\" IN (1, 2)");
            });
            entry.HasKey(x => x.Id);
            entry.Property(x => x.Track).HasMaxLength(12);
            entry.Property(x => x.Title).HasMaxLength(160);
            entry.Property(x => x.Content).HasColumnType("jsonb");
            entry.HasIndex(x => new { x.Track, x.Task });
        });
        model.Entity<WritingAttempt>(entry =>
        {
            entry.ToTable("writing_attempts", table =>
            {
                table.HasCheckConstraint("ck_writing_attempt_revision", "\"Revision\" >= 0");
                table.HasCheckConstraint("ck_writing_attempt_submission", "(\"SubmittedAt\" IS NULL) = (\"Feedback\" IS NULL)");
            });
            entry.HasKey(x => x.Id);
            entry.Property(x => x.Essay).HasMaxLength(WritingScorer.MaxLength);
            entry.Property(x => x.Feedback).HasColumnType("jsonb");
            entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId);
            entry.HasOne(x => x.Prompt).WithMany().HasForeignKey(x => x.PromptId).OnDelete(DeleteBehavior.Restrict);
            entry.HasIndex(x => new { x.UserId, x.PromptId }).IsUnique().HasFilter("\"SubmittedAt\" IS NULL");
            entry.HasIndex(x => new { x.UserId, x.PromptId, x.SubmittedAt });
        });
    }
}
