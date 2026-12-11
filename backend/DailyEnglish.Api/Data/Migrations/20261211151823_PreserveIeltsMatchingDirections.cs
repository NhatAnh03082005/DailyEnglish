using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PreserveIeltsMatchingDirections : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "matching_directions",
                table: "practice_questions",
                type: "character varying(1200)",
                maxLength: 1200,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "matching_group",
                table: "practice_questions",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "matching_directions",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "matching_group",
                table: "practice_questions");
        }
    }
}
