using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Vocabulary;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Data;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<PracticeTest> PracticeTests => Set<PracticeTest>();
    public DbSet<PracticeTestVersion> PracticeTestVersions => Set<PracticeTestVersion>();
    internal DbSet<UserSession> UserSessions => Set<UserSession>();
    internal DbSet<Attempt> Attempts => Set<Attempt>();
    internal DbSet<AttemptAnswer> AttemptAnswers => Set<AttemptAnswer>();
    internal DbSet<AnswerMutation> AnswerMutations => Set<AnswerMutation>();
    internal DbSet<ScoredAttempt> AttemptResults => Set<ScoredAttempt>();
    internal DbSet<LearnerWord> LearnerWords => Set<LearnerWord>();
    internal DbSet<WordQuiz> WordQuizzes => Set<WordQuiz>();
    internal DbSet<WordExercise> WordExercises => Set<WordExercise>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        AttemptMapping.Configure(modelBuilder);
        VocabularyMapping.Configure(modelBuilder);
        modelBuilder.Entity<ApplicationUser>(user =>
        {
            user.Property(e => e.DisplayName).HasMaxLength(60);
            user.HasIndex(e => e.NormalizedEmail).HasDatabaseName("EmailIndex").IsUnique();
        });
        modelBuilder.Entity<IdentityRole<Guid>>().HasData(
            AuthRoles.CreateRole("a3f60097-6b62-43b1-8226-c2cd974f0901", AuthRoles.Learner),
            AuthRoles.CreateRole("a3f60097-6b62-43b1-8226-c2cd974f0902", AuthRoles.Admin));
        modelBuilder.Entity<UserSession>(session =>
        {
            session.ToTable("user_sessions");
            session.HasKey(e => e.TokenHash);
            session.Property(e => e.TokenHash).HasColumnName("token_hash").HasMaxLength(64);
            session.Property(e => e.UserId).HasColumnName("user_id");
            session.Property(e => e.ExpiresAt).HasColumnName("expires_at");
            session.HasOne(e => e.User).WithMany().HasForeignKey(e => e.UserId);
            session.HasIndex(e => e.ExpiresAt);
        });

        modelBuilder.Entity<PracticeTest>(test =>
        {
            test.ToTable("practice_tests", table =>
            {
                table.HasCheckConstraint("ck_practice_tests_exam", "exam IN ('toeic', 'ielts')");
                table.HasCheckConstraint("ck_practice_tests_part", "part BETWEEN 1 AND 7");
            });
            test.HasKey(e => e.Id);
            test.Property(e => e.Id).HasColumnName("id").ValueGeneratedNever();
            test.Property(e => e.Slug).HasColumnName("slug").HasMaxLength(120);
            test.Property(e => e.Title).HasColumnName("title").HasMaxLength(160);
            test.Property(e => e.Exam).HasColumnName("exam").HasMaxLength(8);
            test.Property(e => e.Part).HasColumnName("part");
            test.HasIndex(e => e.Slug).IsUnique();
            test.HasIndex(e => new { e.Exam, e.Part });
        });

        modelBuilder.Entity<PracticeTestVersion>(version =>
        {
            version.ToTable("practice_test_versions", table =>
            {
                table.HasCheckConstraint("ck_test_versions_number", "version_number > 0");
                table.HasCheckConstraint("ck_test_versions_minutes", "suggested_minutes > 0");
            });
            version.HasKey(e => e.Id);
            version.Property(e => e.Id).HasColumnName("id").ValueGeneratedNever();
            version.Property(e => e.PracticeTestId).HasColumnName("practice_test_id");
            version.Property(e => e.Number).HasColumnName("version_number");
            version.Property(e => e.SuggestedMinutes).HasColumnName("suggested_minutes");
            version.Property(e => e.PublishedAt).HasColumnName("published_at");
            version.HasIndex(e => new { e.PracticeTestId, e.Number }).IsUnique();
            version.HasOne(e => e.PracticeTest).WithMany(e => e.Versions)
                .HasForeignKey(e => e.PracticeTestId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<PracticeQuestion>(question =>
        {
            question.ToTable("practice_questions", table =>
            {
                table.HasCheckConstraint("ck_practice_questions_position", "position > 0");
                table.HasCheckConstraint("ck_practice_questions_correct_label", "correct_label IN ('A', 'B', 'C', 'D')");
            });
            question.HasKey(e => e.Id);
            question.Property(e => e.Id).HasColumnName("id").ValueGeneratedNever();
            question.Property(e => e.PracticeTestVersionId).HasColumnName("practice_test_version_id");
            question.Property(e => e.Position).HasColumnName("position");
            question.Property(e => e.Prompt).HasColumnName("prompt");
            question.Property(e => e.CorrectLabel).HasColumnName("correct_label").HasMaxLength(1);
            question.Property(e => e.Explanation).HasColumnName("explanation");
            question.Property(e => e.VocabularyLemma).HasColumnName("vocabulary_lemma").HasMaxLength(100);
            question.HasIndex(e => new { e.PracticeTestVersionId, e.Position }).IsUnique();
            question.HasOne<PracticeTestVersion>().WithMany(e => e.Questions)
                .HasForeignKey(e => e.PracticeTestVersionId);
        });

        modelBuilder.Entity<PracticeOption>(option =>
        {
            option.ToTable("practice_options", table =>
                table.HasCheckConstraint("ck_practice_options_label", "label IN ('A', 'B', 'C', 'D')"));
            option.HasKey(e => new { e.PracticeQuestionId, e.Label });
            option.Property(e => e.PracticeQuestionId).HasColumnName("practice_question_id");
            option.Property(e => e.Label).HasColumnName("label").HasMaxLength(1);
            option.Property(e => e.Text).HasColumnName("text");
            option.HasOne<PracticeQuestion>().WithMany(e => e.Options).HasForeignKey(e => e.PracticeQuestionId);
        });
    }
}
