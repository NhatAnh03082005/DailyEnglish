using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class LeaderboardIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_word_exercises_WordId",
                table: "word_exercises");

            migrationBuilder.CreateIndex(
                name: "IX_xp_ledger_OccurredAt_UserId",
                table: "xp_ledger",
                columns: new[] { "OccurredAt", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_word_exercises_WordId_AnsweredAt",
                table: "word_exercises",
                columns: new[] { "WordId", "AnsweredAt" },
                filter: "\"MemoryAfter\" = 'mastered'");

            migrationBuilder.CreateIndex(
                name: "IX_practice_attempt_results_SubmittedAt",
                table: "practice_attempt_results",
                column: "SubmittedAt");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_xp_ledger_OccurredAt_UserId",
                table: "xp_ledger");

            migrationBuilder.DropIndex(
                name: "IX_word_exercises_WordId_AnsweredAt",
                table: "word_exercises");

            migrationBuilder.DropIndex(
                name: "IX_practice_attempt_results_SubmittedAt",
                table: "practice_attempt_results");

            migrationBuilder.CreateIndex(
                name: "IX_word_exercises_WordId",
                table: "word_exercises",
                column: "WordId");
        }
    }
}
