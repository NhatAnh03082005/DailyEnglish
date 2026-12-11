using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ExpandPracticeHeadingChoices : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions",
                sql: "correct_label ~ '^[A-N]$'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options",
                sql: "label ~ '^[A-N]$'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_correct_label",
                table: "practice_questions",
                sql: "correct_label ~ '^[A-H]$'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_options_label",
                table: "practice_options",
                sql: "label ~ '^[A-H]$'");
        }
    }
}
