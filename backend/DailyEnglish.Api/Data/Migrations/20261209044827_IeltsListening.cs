using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class IeltsListening : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_answer_shape",
                table: "practice_questions");

            migrationBuilder.DropIndex(
                name: "IX_practice_listening_clips_id",
                table: "practice_listening_clips");

            migrationBuilder.AddColumn<string>(
                name: "skill",
                table: "practice_tests",
                type: "character varying(12)",
                maxLength: 12,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "title",
                table: "practice_listening_clips",
                type: "character varying(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ListeningBand",
                table: "practice_attempt_results",
                type: "numeric(2,1)",
                precision: 2,
                scale: 1,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_tests_skill",
                table: "practice_tests",
                sql: "skill IS NULL OR (skill = 'listening' AND exam = 'ielts' AND track IS NULL AND part BETWEEN 0 AND 4)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_answer_shape",
                table: "practice_questions",
                sql: "(question_type IS NOT NULL AND question_type IN ('completion', 'form-completion', 'note-completion')\n    AND correct_label IS NULL AND max_words IS NOT NULL\n    AND max_words BETWEEN 1 AND 5 AND accepted_answers IS NOT NULL AND cardinality(accepted_answers) > 0)\nOR ((question_type IS NULL OR question_type IN ('multiple-choice', 'true-false-not-given', 'matching-headings', 'matching'))\n    AND correct_label IS NOT NULL AND max_words IS NULL AND accepted_answers IS NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_tests_skill",
                table: "practice_tests");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_answer_shape",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "skill",
                table: "practice_tests");

            migrationBuilder.DropColumn(
                name: "title",
                table: "practice_listening_clips");

            migrationBuilder.DropColumn(
                name: "ListeningBand",
                table: "practice_attempt_results");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_answer_shape",
                table: "practice_questions",
                sql: "(question_type IS NOT NULL AND question_type = 'completion' AND correct_label IS NULL AND max_words IS NOT NULL\n    AND max_words BETWEEN 1 AND 5 AND accepted_answers IS NOT NULL AND cardinality(accepted_answers) > 0)\nOR ((question_type IS NULL OR question_type IN ('multiple-choice', 'true-false-not-given', 'matching-headings'))\n    AND correct_label IS NOT NULL AND max_words IS NULL AND accepted_answers IS NULL)");

            migrationBuilder.CreateIndex(
                name: "IX_practice_listening_clips_id",
                table: "practice_listening_clips",
                column: "id",
                unique: true);
        }
    }
}
