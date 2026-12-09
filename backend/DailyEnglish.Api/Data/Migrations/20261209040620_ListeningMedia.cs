using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ListeningMedia : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "listening_clip_id",
                table: "practice_questions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "practice_listening_clips",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    practice_test_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    has_image = table.Column<bool>(type: "boolean", nullable: false),
                    transcript = table.Column<string[]>(type: "text[]", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_listening_clips", x => new { x.practice_test_version_id, x.id });
                    table.CheckConstraint("ck_listening_clips_transcript", "cardinality(transcript) > 0");
                    table.ForeignKey(
                        name: "FK_practice_listening_clips_practice_test_versions_practice_te~",
                        column: x => x.practice_test_version_id,
                        principalTable: "practice_test_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_practice_questions_practice_test_version_id_listening_clip_~",
                table: "practice_questions",
                columns: new[] { "practice_test_version_id", "listening_clip_id" });

            migrationBuilder.CreateIndex(
                name: "IX_practice_listening_clips_id",
                table: "practice_listening_clips",
                column: "id",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_practice_questions_practice_listening_clips_practice_test_v~",
                table: "practice_questions",
                columns: new[] { "practice_test_version_id", "listening_clip_id" },
                principalTable: "practice_listening_clips",
                principalColumns: new[] { "practice_test_version_id", "id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_practice_questions_practice_listening_clips_practice_test_v~",
                table: "practice_questions");

            migrationBuilder.DropTable(
                name: "practice_listening_clips");

            migrationBuilder.DropIndex(
                name: "IX_practice_questions_practice_test_version_id_listening_clip_~",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "listening_clip_id",
                table: "practice_questions");
        }
    }
}
