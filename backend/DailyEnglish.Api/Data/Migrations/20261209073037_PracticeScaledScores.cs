using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PracticeScaledScores : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<int>(
                name: "TargetCorrect",
                table: "practice_attempts",
                type: "integer",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AddColumn<string>(
                name: "ScoreVersion",
                table: "practice_attempts",
                type: "character varying(48)",
                maxLength: 48,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "TargetValue",
                table: "practice_attempts",
                type: "numeric(5,1)",
                precision: 5,
                scale: 1,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ListeningCorrect",
                table: "practice_attempt_results",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ListeningScore",
                table: "practice_attempt_results",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ListeningTotal",
                table: "practice_attempt_results",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReadingCorrect",
                table: "practice_attempt_results",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReadingScore",
                table: "practice_attempt_results",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReadingTotal",
                table: "practice_attempt_results",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "TargetMet",
                table: "practice_attempt_results",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ToeicTotalScore",
                table: "practice_attempt_results",
                type: "integer",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_attempt_target",
                table: "practice_attempts",
                sql: "(\"TargetCorrect\" IS NOT NULL AND \"TargetCorrect\" > 0 AND \"TargetValue\" IS NULL)\nOR (\"TargetCorrect\" IS NULL AND \"TargetValue\" IS NOT NULL AND \"TargetValue\" > 0 AND \"ScoreVersion\" IS NOT NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_practice_attempt_target",
                table: "practice_attempts");

            migrationBuilder.DropColumn(
                name: "ScoreVersion",
                table: "practice_attempts");

            migrationBuilder.DropColumn(
                name: "TargetValue",
                table: "practice_attempts");

            migrationBuilder.DropColumn(
                name: "ListeningCorrect",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "ListeningScore",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "ListeningTotal",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "ReadingCorrect",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "ReadingScore",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "ReadingTotal",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "TargetMet",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "ToeicTotalScore",
                table: "practice_attempt_results");

            migrationBuilder.AlterColumn<int>(
                name: "TargetCorrect",
                table: "practice_attempts",
                type: "integer",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);
        }
    }
}
