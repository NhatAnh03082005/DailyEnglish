using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class VocabularyStudyModes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "MemoryStatus",
                table: "word_quizzes",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Mode",
                table: "word_quizzes",
                type: "text",
                nullable: false,
                defaultValue: "choose-meaning");

            migrationBuilder.AddColumn<bool>(
                name: "ReviewMistakes",
                table: "word_quizzes",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Source",
                table: "word_quizzes",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ExpectedText",
                table: "word_exercises",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Prompt",
                table: "word_exercises",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SubmittedText",
                table: "word_exercises",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "WasCorrect",
                table: "word_exercises",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CorrectCount",
                table: "learner_words",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "FromMistake",
                table: "learner_words",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "IncorrectCount",
                table: "learner_words",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.Sql("""
                UPDATE word_exercises
                SET "WasCorrect" = "ChosenIndex" = "CorrectIndex"
                WHERE "AnsweredAt" IS NOT NULL;

                UPDATE learner_words AS word
                SET "CorrectCount" = totals.correct, "IncorrectCount" = totals.incorrect
                FROM (
                    SELECT "WordId", count(*) FILTER (WHERE "WasCorrect")::int AS correct,
                        count(*) FILTER (WHERE NOT "WasCorrect")::int AS incorrect
                    FROM word_exercises
                    WHERE "AnsweredAt" IS NOT NULL
                    GROUP BY "WordId"
                ) AS totals
                WHERE word."Id" = totals."WordId";

                UPDATE learner_words AS word
                SET "FromMistake" = word."SourceOccurrenceId" IS NULL OR NOT EXISTS (
                    SELECT 1
                    FROM practice_questions AS question
                    JOIN practice_attempt_answers AS answer ON answer."QuestionId" = question.id
                    WHERE question.id = word."SourceQuestionId" AND answer."AttemptId" = word."SourceAttemptId"
                        AND answer."Answer" <> ''
                        AND (answer."Answer" = question.correct_label OR EXISTS (
                            SELECT 1 FROM unnest(question.accepted_answers) AS accepted(value)
                            WHERE lower(accepted.value) = lower(answer."Answer")
                        ))
                );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MemoryStatus",
                table: "word_quizzes");

            migrationBuilder.DropColumn(
                name: "Mode",
                table: "word_quizzes");

            migrationBuilder.DropColumn(
                name: "ReviewMistakes",
                table: "word_quizzes");

            migrationBuilder.DropColumn(
                name: "Source",
                table: "word_quizzes");

            migrationBuilder.DropColumn(
                name: "ExpectedText",
                table: "word_exercises");

            migrationBuilder.DropColumn(
                name: "Prompt",
                table: "word_exercises");

            migrationBuilder.DropColumn(
                name: "SubmittedText",
                table: "word_exercises");

            migrationBuilder.DropColumn(
                name: "WasCorrect",
                table: "word_exercises");

            migrationBuilder.DropColumn(
                name: "CorrectCount",
                table: "learner_words");

            migrationBuilder.DropColumn(
                name: "FromMistake",
                table: "learner_words");

            migrationBuilder.DropColumn(
                name: "IncorrectCount",
                table: "learner_words");
        }
    }
}
