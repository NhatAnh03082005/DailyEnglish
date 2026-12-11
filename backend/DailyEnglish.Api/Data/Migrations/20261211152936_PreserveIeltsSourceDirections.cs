using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PreserveIeltsSourceDirections : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "matching_group",
                table: "practice_questions",
                newName: "source_group");

            migrationBuilder.RenameColumn(
                name: "matching_directions",
                table: "practice_questions",
                newName: "source_directions");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "source_group",
                table: "practice_questions",
                newName: "matching_group");

            migrationBuilder.RenameColumn(
                name: "source_directions",
                table: "practice_questions",
                newName: "matching_directions");
        }
    }
}
