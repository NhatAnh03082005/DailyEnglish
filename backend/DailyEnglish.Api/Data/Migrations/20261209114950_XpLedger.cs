using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class XpLedger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "StartedAt",
                table: "word_quizzes",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "XpEligibility",
                table: "practice_attempt_results",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "LastCorrectAt",
                table: "learner_words",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "xp_ledger",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    EventKey = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    ActivityType = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    ActivityId = table.Column<Guid>(type: "uuid", nullable: false),
                    BusinessId = table.Column<Guid>(type: "uuid", nullable: false),
                    RuleVersion = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    OccurredAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Xp = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_xp_ledger", x => new { x.UserId, x.Kind, x.EventKey });
                    table.CheckConstraint("ck_xp_ledger_positive", "\"Xp\" > 0");
                    table.ForeignKey(
                        name: "FK_xp_ledger_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_xp_ledger_UserId_ActivityType_ActivityId",
                table: "xp_ledger",
                columns: new[] { "UserId", "ActivityType", "ActivityId" });

            migrationBuilder.CreateIndex(
                name: "IX_xp_ledger_UserId_OccurredAt",
                table: "xp_ledger",
                columns: new[] { "UserId", "OccurredAt" });

            migrationBuilder.Sql("""
                INSERT INTO xp_ledger ("UserId", "Kind", "EventKey", "ActivityType", "ActivityId", "BusinessId", "RuleVersion", "OccurredAt", "Xp")
                SELECT p."UserId", 'legacy-practice', p."AttemptId"::text, 'attempt', p."AttemptId", p."AttemptId",
                    'legacy-v0', r."SubmittedAt", p."Xp"
                FROM practice_rewards p JOIN practice_attempt_results r ON r."AttemptId" = p."AttemptId"
                WHERE p."Xp" > 0;

                INSERT INTO xp_ledger ("UserId", "Kind", "EventKey", "ActivityType", "ActivityId", "BusinessId", "RuleVersion", "OccurredAt", "Xp")
                SELECT w."UserId", 'legacy-vocabulary', e."Id"::text, 'vocabulary', e."QuizId", e."Id",
                    'legacy-v0', e."AnsweredAt", e."AwardedXp"
                FROM word_exercises e JOIN learner_words w ON w."Id" = e."WordId"
                WHERE e."AwardedXp" > 0 AND e."AnsweredAt" IS NOT NULL;

                UPDATE learner_words w SET "LastCorrectAt" = completed.last_correct_at
                FROM (
                    SELECT "WordId", max("AnsweredAt") AS last_correct_at
                    FROM word_exercises WHERE "WasCorrect" IS TRUE GROUP BY "WordId"
                ) completed
                WHERE w."Id" = completed."WordId";
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "xp_ledger");

            migrationBuilder.DropColumn(
                name: "StartedAt",
                table: "word_quizzes");

            migrationBuilder.DropColumn(
                name: "XpEligibility",
                table: "practice_attempt_results");

            migrationBuilder.DropColumn(
                name: "LastCorrectAt",
                table: "learner_words");
        }
    }
}
