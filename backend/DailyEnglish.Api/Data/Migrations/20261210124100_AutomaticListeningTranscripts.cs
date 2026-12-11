using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AutomaticListeningTranscripts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string[]>(
                name: "automatic_transcript",
                table: "practice_listening_clips",
                type: "text[]",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_listening_clips_automatic_transcript",
                table: "practice_listening_clips",
                sql: "automatic_transcript IS NULL OR cardinality(automatic_transcript) BETWEEN 1 AND 100");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_listening_clips_automatic_transcript",
                table: "practice_listening_clips");

            migrationBuilder.DropColumn(
                name: "automatic_transcript",
                table: "practice_listening_clips");
        }
    }
}
