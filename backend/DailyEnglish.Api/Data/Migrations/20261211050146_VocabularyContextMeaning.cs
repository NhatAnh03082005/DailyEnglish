using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class VocabularyContextMeaning : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ContextMeaning",
                table: "vocabulary_occurrences",
                type: "character varying(400)",
                maxLength: 400,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ContextMeaning",
                table: "vocabulary_occurrences");
        }
    }
}
