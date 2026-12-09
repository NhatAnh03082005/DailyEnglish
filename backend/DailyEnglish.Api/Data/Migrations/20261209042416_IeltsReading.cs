using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class IeltsReading : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options");

            migrationBuilder.AddColumn<string>(
                name: "track",
                table: "practice_tests",
                type: "character varying(12)",
                maxLength: 12,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "correct_label",
                table: "practice_questions",
                type: "character varying(1)",
                maxLength: 1,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(1)",
                oldMaxLength: 1);

            migrationBuilder.AddColumn<string[]>(
                name: "accepted_answers",
                table: "practice_questions",
                type: "text[]",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "max_words",
                table: "practice_questions",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "question_type",
                table: "practice_questions",
                type: "character varying(24)",
                maxLength: 24,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ReadingBand",
                table: "practice_attempt_results",
                type: "numeric(2,1)",
                precision: 2,
                scale: 1,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Answer",
                table: "practice_attempt_answers",
                type: "character varying(120)",
                maxLength: 120,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(1)",
                oldMaxLength: 1);

            migrationBuilder.AlterColumn<string>(
                name: "Answer",
                table: "practice_answer_mutations",
                type: "character varying(120)",
                maxLength: 120,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(1)",
                oldMaxLength: 1);

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests",
                sql: "part BETWEEN 1 AND 7 OR (exam = 'ielts' AND part = 0)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_tests_track",
                table: "practice_tests",
                sql: "track IS NULL OR (exam = 'ielts' AND track IN ('academic', 'general'))");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_answer_shape",
                table: "practice_questions",
                sql: "(question_type IS NOT NULL AND question_type = 'completion' AND correct_label IS NULL AND max_words IS NOT NULL\n    AND max_words BETWEEN 1 AND 5 AND accepted_answers IS NOT NULL AND cardinality(accepted_answers) > 0)\nOR ((question_type IS NULL OR question_type IN ('multiple-choice', 'true-false-not-given', 'matching-headings'))\n    AND correct_label IS NOT NULL AND max_words IS NULL AND accepted_answers IS NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions",
                sql: "correct_label ~ '^[A-H]$'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options",
                sql: "label ~ '^[A-H]$'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_tests_track",
                table: "practice_tests");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_answer_shape",
                table: "practice_questions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options");

            migrationBuilder.DropColumn(
                name: "track",
                table: "practice_tests");

            migrationBuilder.DropColumn(
                name: "accepted_answers",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "max_words",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "question_type",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "ReadingBand",
                table: "practice_attempt_results");

            migrationBuilder.AlterColumn<string>(
                name: "correct_label",
                table: "practice_questions",
                type: "character varying(1)",
                maxLength: 1,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(1)",
                oldMaxLength: 1,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Answer",
                table: "practice_attempt_answers",
                type: "character varying(1)",
                maxLength: 1,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(120)",
                oldMaxLength: 120);

            migrationBuilder.AlterColumn<string>(
                name: "Answer",
                table: "practice_answer_mutations",
                type: "character varying(1)",
                maxLength: 1,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(120)",
                oldMaxLength: 120);

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests",
                sql: "part BETWEEN 1 AND 7");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions",
                sql: "correct_label IN ('A', 'B', 'C', 'D')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options",
                sql: "label IN ('A', 'B', 'C', 'D')");
        }
    }
}
