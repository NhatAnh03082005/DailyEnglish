using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PracticeCatalogAndMistakeRetries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "SourceAttemptId",
                table: "practice_attempts",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "practice_bookmarks",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    TestId = table.Column<Guid>(type: "uuid", nullable: false),
                    SavedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_bookmarks", x => new { x.UserId, x.TestId });
                    table.ForeignKey(
                        name: "FK_practice_bookmarks_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_practice_bookmarks_practice_tests_TestId",
                        column: x => x.TestId,
                        principalTable: "practice_tests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_practice_attempts_SourceAttemptId",
                table: "practice_attempts",
                column: "SourceAttemptId");

            migrationBuilder.CreateIndex(
                name: "IX_practice_bookmarks_TestId",
                table: "practice_bookmarks",
                column: "TestId");

            migrationBuilder.AddForeignKey(
                name: "FK_practice_attempts_practice_attempts_SourceAttemptId",
                table: "practice_attempts",
                column: "SourceAttemptId",
                principalTable: "practice_attempts",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_practice_attempts_practice_attempts_SourceAttemptId",
                table: "practice_attempts");

            migrationBuilder.DropTable(
                name: "practice_bookmarks");

            migrationBuilder.DropIndex(
                name: "IX_practice_attempts_SourceAttemptId",
                table: "practice_attempts");

            migrationBuilder.DropColumn(
                name: "SourceAttemptId",
                table: "practice_attempts");
        }
    }
}
