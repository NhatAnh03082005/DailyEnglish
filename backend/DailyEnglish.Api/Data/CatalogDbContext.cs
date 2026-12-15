using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Modules.Etl;
using DailyEnglish.Api.Modules.Writing;
using DailyEnglish.Api.Modules.Profile;
using DailyEnglish.Api.Modules.Lumi;
using DailyEnglish.Api.Rewards;
using DailyEnglish.Api.Vocabulary;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Data;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options, IConfiguration? configuration = null)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<PracticeTest> PracticeTests => Set<PracticeTest>();
    public DbSet<PracticeTestVersion> PracticeTestVersions => Set<PracticeTestVersion>();
    internal IQueryable<PracticeTestVersion> AvailablePracticeVersions => PracticeTestVersions.Where(version =>
        version.PublishedAt != null && version.PracticeTest.Slug != EtlSources.WikibooksSlug &&
        (AllowFullToeicFixture || version.PracticeTest.Slug != ToeicFullSeed.Slug));
    internal bool AllowFullToeicFixture => configuration?.GetValue<bool>("DailyEnglishSeed:EnableFullToeicFixture") == true;
    internal DbSet<UserSession> UserSessions => Set<UserSession>();
    internal DbSet<PasswordReset> PasswordResets => Set<PasswordReset>();
    internal DbSet<LearningGoal> LearningGoals => Set<LearningGoal>();
    internal DbSet<LearnerLumi> LearnerLumi => Set<LearnerLumi>();
    internal DbSet<LumiUnlock> LumiUnlocks => Set<LumiUnlock>();
    internal DbSet<Attempt> Attempts => Set<Attempt>();
    internal DbSet<AttemptAnswer> AttemptAnswers => Set<AttemptAnswer>();
    internal DbSet<AnswerMutation> AnswerMutations => Set<AnswerMutation>();
    internal DbSet<ScoredAttempt> AttemptResults => Set<ScoredAttempt>();
    internal DbSet<LearnerWord> LearnerWords => Set<LearnerWord>();
    internal DbSet<VocabularyOccurrence> VocabularyOccurrences => Set<VocabularyOccurrence>();
    internal DbSet<WordQuiz> WordQuizzes => Set<WordQuiz>();
    internal DbSet<WordExercise> WordExercises => Set<WordExercise>();
    internal DbSet<XpEntry> XpEntries => Set<XpEntry>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        EtlMapping.Configure(modelBuilder);
        WritingMapping.Configure(modelBuilder);
        AttemptMapping.Configure(modelBuilder);
        PracticeBookmark.Configure(modelBuilder);
        VocabularyMapping.Configure(modelBuilder);
        VocabularySetMapping.Configure(modelBuilder);
        XpLedger.Configure(modelBuilder);
        PasswordReset.Configure(modelBuilder);
        LearningGoal.Configure(modelBuilder);
        LumiMapping.Configure(modelBuilder);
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
                table.HasCheckConstraint("ck_practice_tests_part", "part BETWEEN 0 AND 7");
                table.HasCheckConstraint("ck_practice_tests_track", "track IS NULL OR (exam = 'ielts' AND track IN ('academic', 'general'))");
                table.HasCheckConstraint("ck_practice_tests_skill", "skill IS NULL OR (skill = 'listening' AND exam = 'ielts' AND track IS NULL AND part BETWEEN 0 AND 4)");
            });
            test.HasKey(e => e.Id);
            test.Property(e => e.Id).HasColumnName("id").ValueGeneratedNever();
            test.Property(e => e.Slug).HasColumnName("slug").HasMaxLength(120);
            test.Property(e => e.Title).HasColumnName("title").HasMaxLength(160);
            test.Property(e => e.Exam).HasColumnName("exam").HasMaxLength(8);
            test.Property(e => e.Part).HasColumnName("part");
            test.Property(e => e.Track).HasColumnName("track").HasMaxLength(12);
            test.Property(e => e.Skill).HasColumnName("skill").HasMaxLength(12);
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
            version.Property(e => e.PublishedTitle).HasColumnName("published_title").HasMaxLength(160);
            version.Property(e => e.EtlContentHash).HasColumnName("etl_content_hash").HasMaxLength(64);
            version.Property(e => e.FullListeningClipId).HasColumnName("full_listening_clip_id");
            version.Property(e => e.VocabularyIndexedAt).HasColumnName("vocabulary_indexed_at");
            version.HasIndex(e => new { e.PracticeTestId, e.Number }).IsUnique();
            version.HasIndex(e => new { e.PracticeTestId, e.EtlContentHash }).IsUnique();
            version.HasOne(e => e.PracticeTest).WithMany(e => e.Versions)
                .HasForeignKey(e => e.PracticeTestId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<PracticePassage>(passage =>
        {
            passage.ToTable("practice_passages", table =>
                table.HasCheckConstraint("ck_practice_passages_documents", "cardinality(documents) BETWEEN 1 AND 3"));
            passage.HasKey(e => new { e.PracticeTestVersionId, e.Id });
            passage.Property(e => e.PracticeTestVersionId).HasColumnName("practice_test_version_id");
            passage.Property(e => e.Id).HasColumnName("id");
            passage.Property(e => e.Title).HasColumnName("title").HasMaxLength(160);
            passage.Property(e => e.Documents).HasColumnName("documents");
            passage.Property(e => e.TableLayout).HasColumnName("table_layout").HasColumnType("jsonb");
            passage.HasOne<PracticeTestVersion>().WithMany(e => e.Passages)
                .HasForeignKey(e => e.PracticeTestVersionId);
        });

        modelBuilder.Entity<PracticeListeningClip>(clip =>
        {
            clip.ToTable("practice_listening_clips", table =>
            {
                table.HasCheckConstraint("ck_listening_clips_transcript", "cardinality(transcript) <= 100");
                table.HasCheckConstraint("ck_listening_clips_automatic_transcript",
                    "automatic_transcript IS NULL OR cardinality(automatic_transcript) BETWEEN 1 AND 100");
            });
            clip.HasKey(e => new { e.PracticeTestVersionId, e.Id });
            clip.Property(e => e.PracticeTestVersionId).HasColumnName("practice_test_version_id");
            clip.Property(e => e.Id).HasColumnName("id");
            clip.Property(e => e.HasImage).HasColumnName("has_image");
            clip.Property(e => e.Title).HasColumnName("title").HasMaxLength(160);
            clip.Property(e => e.Transcript).HasColumnName("transcript");
            clip.Property(e => e.AutomaticTranscript).HasColumnName("automatic_transcript");
            clip.HasOne<PracticeTestVersion>().WithMany(e => e.ListeningClips).HasForeignKey(e => e.PracticeTestVersionId);
        });

        modelBuilder.Entity<PracticeQuestion>(question =>
        {
            question.ToTable("practice_questions", table =>
            {
                table.HasCheckConstraint("ck_practice_questions_position", "position > 0");
                table.HasCheckConstraint("ck_practice_questions_part", "part BETWEEN 1 AND 7");
                table.HasCheckConstraint("ck_practice_questions_correct_label", "correct_label ~ '^[A-N]$'");
                table.HasCheckConstraint("ck_practice_questions_answer_shape", """
                    (question_type IS NOT NULL AND question_type IN ('completion', 'form-completion', 'note-completion')
                        AND correct_label IS NULL AND max_words IS NOT NULL
                        AND max_words BETWEEN 1 AND 5 AND accepted_answers IS NOT NULL AND cardinality(accepted_answers) > 0)
                    OR ((question_type IS NULL OR question_type IN ('multiple-choice', 'true-false-not-given', 'matching-headings', 'matching'))
                        AND correct_label IS NOT NULL AND max_words IS NULL AND accepted_answers IS NULL)
                    """);
            });
            question.HasKey(e => e.Id);
            question.Property(e => e.Id).HasColumnName("id").ValueGeneratedNever();
            question.Property(e => e.PracticeTestVersionId).HasColumnName("practice_test_version_id");
            question.Property(e => e.PassageId).HasColumnName("passage_id");
            question.Property(e => e.ListeningClipId).HasColumnName("listening_clip_id");
            question.Property(e => e.Position).HasColumnName("position");
            question.Property(e => e.Part).HasColumnName("part");
            question.Property(e => e.Prompt).HasColumnName("prompt");
            question.Property(e => e.CorrectLabel).HasColumnName("correct_label").HasMaxLength(1);
            question.Property(e => e.QuestionType).HasColumnName("question_type").HasMaxLength(24);
            question.Property(e => e.SourceGroup).HasColumnName("source_group");
            question.Property(e => e.SourceDirections).HasColumnName("source_directions").HasMaxLength(1200);
            question.Property(e => e.MaxWords).HasColumnName("max_words");
            question.Property(e => e.AcceptedAnswers).HasColumnName("accepted_answers");
            question.Property(e => e.Explanation).HasColumnName("explanation");
            question.Property(e => e.VocabularyLemma).HasColumnName("vocabulary_lemma").HasMaxLength(100);
            question.HasIndex(e => new { e.PracticeTestVersionId, e.Position }).IsUnique();
            question.HasOne<PracticeTestVersion>().WithMany(e => e.Questions)
                .HasForeignKey(e => e.PracticeTestVersionId);
            question.HasOne(e => e.Passage).WithMany()
                .HasForeignKey(e => new { e.PracticeTestVersionId, e.PassageId }).OnDelete(DeleteBehavior.NoAction);
            question.HasOne(e => e.ListeningClip).WithMany()
                .HasForeignKey(e => new { e.PracticeTestVersionId, e.ListeningClipId }).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<PracticeOption>(option =>
        {
            option.ToTable("practice_options", table =>
                table.HasCheckConstraint("ck_practice_options_label", "label ~ '^[A-N]$'"));
            option.HasKey(e => new { e.PracticeQuestionId, e.Label });
            option.Property(e => e.PracticeQuestionId).HasColumnName("practice_question_id");
            option.Property(e => e.Label).HasColumnName("label").HasMaxLength(1);
            option.Property(e => e.Text).HasColumnName("text");
            option.HasOne<PracticeQuestion>().WithMany(e => e.Options).HasForeignKey(e => e.PracticeQuestionId);
        });
    }
}
