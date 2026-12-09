using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PracticeSelections : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests");

            migrationBuilder.AddColumn<int>(
                name: "part",
                table: "practice_questions",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<Guid[]>(
                name: "QuestionIds",
                table: "practice_attempts",
                type: "uuid[]",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SelectionKey",
                table: "practice_attempts",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests",
                sql: "part BETWEEN 0 AND 7");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_questions_part",
                table: "practice_questions",
                sql: "part BETWEEN 1 AND 7");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests");

            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_questions_part",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "part",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "QuestionIds",
                table: "practice_attempts");

            migrationBuilder.DropColumn(
                name: "SelectionKey",
                table: "practice_attempts");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_tests_part",
                table: "practice_tests",
                sql: "part BETWEEN 1 AND 7 OR (exam = 'ielts' AND part = 0)");
        }
    }
}
