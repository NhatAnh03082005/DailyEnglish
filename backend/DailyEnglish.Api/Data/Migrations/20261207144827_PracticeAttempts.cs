using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PracticeAttempts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "practice_attempts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    TestVersionId = table.Column<Guid>(type: "uuid", nullable: false),
                    TargetCorrect = table.Column<int>(type: "integer", nullable: false),
                    Mode = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    StartedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ExpiresAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Revision = table.Column<int>(type: "integer", nullable: false),
                    SubmittedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_attempts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_practice_attempts_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_practice_attempts_practice_test_versions_TestVersionId",
                        column: x => x.TestVersionId,
                        principalTable: "practice_test_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "practice_answer_mutations",
                columns: table => new
                {
                    AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClientMutationId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Answer = table.Column<string>(type: "character varying(1)", maxLength: 1, nullable: false),
                    BaseRevision = table.Column<int>(type: "integer", nullable: false),
                    Revision = table.Column<int>(type: "integer", nullable: false),
                    SavedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_answer_mutations", x => new { x.AttemptId, x.ClientMutationId });
                    table.ForeignKey(
                        name: "FK_practice_answer_mutations_practice_attempts_AttemptId",
                        column: x => x.AttemptId,
                        principalTable: "practice_attempts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "practice_attempt_answers",
                columns: table => new
                {
                    AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Answer = table.Column<string>(type: "character varying(1)", maxLength: 1, nullable: false),
                    Revision = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_attempt_answers", x => new { x.AttemptId, x.QuestionId });
                    table.ForeignKey(
                        name: "FK_practice_attempt_answers_practice_attempts_AttemptId",
                        column: x => x.AttemptId,
                        principalTable: "practice_attempts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_practice_attempt_answers_practice_questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "practice_questions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "practice_attempt_results",
                columns: table => new
                {
                    AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    CorrectCount = table.Column<int>(type: "integer", nullable: false),
                    TotalCount = table.Column<int>(type: "integer", nullable: false),
                    AwardedXp = table.Column<int>(type: "integer", nullable: false),
                    SubmittedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    SubmissionKey = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_attempt_results", x => x.AttemptId);
                    table.ForeignKey(
                        name: "FK_practice_attempt_results_practice_attempts_AttemptId",
                        column: x => x.AttemptId,
                        principalTable: "practice_attempts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "practice_rewards",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    TestVersionId = table.Column<Guid>(type: "uuid", nullable: false),
                    AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    Xp = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_rewards", x => new { x.UserId, x.TestVersionId });
                    table.ForeignKey(
                        name: "FK_practice_rewards_practice_attempts_AttemptId",
                        column: x => x.AttemptId,
                        principalTable: "practice_attempts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_practice_attempt_answers_QuestionId",
                table: "practice_attempt_answers",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_practice_attempts_TestVersionId",
                table: "practice_attempts",
                column: "TestVersionId");

            migrationBuilder.CreateIndex(
                name: "IX_practice_attempts_UserId_TestVersionId_StartedAt",
                table: "practice_attempts",
                columns: new[] { "UserId", "TestVersionId", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_practice_rewards_AttemptId",
                table: "practice_rewards",
                column: "AttemptId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "practice_answer_mutations");

            migrationBuilder.DropTable(
                name: "practice_attempt_answers");

            migrationBuilder.DropTable(
                name: "practice_attempt_results");

            migrationBuilder.DropTable(
                name: "practice_rewards");

            migrationBuilder.DropTable(
                name: "practice_attempts");
        }
    }
}
