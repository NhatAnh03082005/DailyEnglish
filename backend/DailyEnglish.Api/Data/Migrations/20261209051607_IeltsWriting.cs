using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class IeltsWriting : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "writing_prompts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Track = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    Task = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    Content = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_writing_prompts", x => x.Id);
                    table.CheckConstraint("ck_writing_prompt_task", "\"Task\" IN (1, 2)");
                    table.CheckConstraint("ck_writing_prompt_track", "\"Track\" IN ('academic', 'general')");
                });

            migrationBuilder.CreateTable(
                name: "writing_attempts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    PromptId = table.Column<Guid>(type: "uuid", nullable: false),
                    Essay = table.Column<string>(type: "character varying(16000)", maxLength: 16000, nullable: false),
                    Revision = table.Column<int>(type: "integer", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    SubmittedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Feedback = table.Column<string>(type: "jsonb", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_writing_attempts", x => x.Id);
                    table.CheckConstraint("ck_writing_attempt_revision", "\"Revision\" >= 0");
                    table.CheckConstraint("ck_writing_attempt_submission", "(\"SubmittedAt\" IS NULL) = (\"Feedback\" IS NULL)");
                    table.ForeignKey(
                        name: "FK_writing_attempts_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_writing_attempts_writing_prompts_PromptId",
                        column: x => x.PromptId,
                        principalTable: "writing_prompts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_writing_attempts_PromptId",
                table: "writing_attempts",
                column: "PromptId");

            migrationBuilder.CreateIndex(
                name: "IX_writing_attempts_UserId_PromptId",
                table: "writing_attempts",
                columns: new[] { "UserId", "PromptId" },
                unique: true,
                filter: "\"SubmittedAt\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_writing_attempts_UserId_PromptId_SubmittedAt",
                table: "writing_attempts",
                columns: new[] { "UserId", "PromptId", "SubmittedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_writing_prompts_Track_Task",
                table: "writing_prompts",
                columns: new[] { "Track", "Task" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "writing_attempts");

            migrationBuilder.DropTable(
                name: "writing_prompts");
        }
    }
}
