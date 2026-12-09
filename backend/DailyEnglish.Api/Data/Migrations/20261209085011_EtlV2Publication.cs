using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class EtlV2Publication : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "etl_content_hash",
                table: "practice_test_versions",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "published_title",
                table: "practice_test_versions",
                type: "character varying(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "etl_published_media",
                columns: table => new
                {
                    PracticeTestVersionId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClipId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kind = table.Column<string>(type: "text", nullable: false),
                    ObjectKey = table.Column<string>(type: "text", nullable: false),
                    Sha256 = table.Column<string>(type: "text", nullable: false),
                    Size = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_etl_published_media", x => new { x.PracticeTestVersionId, x.ClipId, x.Kind });
                    table.ForeignKey(
                        name: "FK_etl_published_media_practice_listening_clips_PracticeTestVe~",
                        columns: x => new { x.PracticeTestVersionId, x.ClipId },
                        principalTable: "practice_listening_clips",
                        principalColumns: new[] { "practice_test_version_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_practice_test_versions_practice_test_id_etl_content_hash",
                table: "practice_test_versions",
                columns: new[] { "practice_test_id", "etl_content_hash" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "etl_published_media");

            migrationBuilder.DropIndex(
                name: "IX_practice_test_versions_practice_test_id_etl_content_hash",
                table: "practice_test_versions");

            migrationBuilder.DropColumn(
                name: "etl_content_hash",
                table: "practice_test_versions");

            migrationBuilder.DropColumn(
                name: "published_title",
                table: "practice_test_versions");
        }
    }
}
