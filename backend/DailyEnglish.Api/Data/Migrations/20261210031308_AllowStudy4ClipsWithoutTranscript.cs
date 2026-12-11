using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AllowStudy4ClipsWithoutTranscript : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_listening_clips_transcript",
                table: "practice_listening_clips");

            migrationBuilder.AddCheckConstraint(
                name: "ck_listening_clips_transcript",
                table: "practice_listening_clips",
                sql: "cardinality(transcript) <= 100");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_listening_clips_transcript",
                table: "practice_listening_clips");

            migrationBuilder.AddCheckConstraint(
                name: "ck_listening_clips_transcript",
                table: "practice_listening_clips",
                sql: "cardinality(transcript) > 0");
        }
    }
}
