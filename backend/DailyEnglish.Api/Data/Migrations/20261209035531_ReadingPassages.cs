using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ReadingPassages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "passage_id",
                table: "practice_questions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "practice_passages",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    practice_test_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    documents = table.Column<string[]>(type: "text[]", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_passages", x => new { x.practice_test_version_id, x.id });
                    table.CheckConstraint("ck_practice_passages_documents", "cardinality(documents) BETWEEN 1 AND 3");
                    table.ForeignKey(
                        name: "FK_practice_passages_practice_test_versions_practice_test_vers~",
                        column: x => x.practice_test_version_id,
                        principalTable: "practice_test_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_practice_questions_practice_test_version_id_passage_id",
                table: "practice_questions",
                columns: new[] { "practice_test_version_id", "passage_id" });

            migrationBuilder.AddForeignKey(
                name: "FK_practice_questions_practice_passages_practice_test_version_~",
                table: "practice_questions",
                columns: new[] { "practice_test_version_id", "passage_id" },
                principalTable: "practice_passages",
                principalColumns: new[] { "practice_test_version_id", "id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_practice_questions_practice_passages_practice_test_version_~",
                table: "practice_questions");

            migrationBuilder.DropTable(
                name: "practice_passages");

            migrationBuilder.DropIndex(
                name: "IX_practice_questions_practice_test_version_id_passage_id",
                table: "practice_questions");

            migrationBuilder.DropColumn(
                name: "passage_id",
                table: "practice_questions");
        }
    }
}
