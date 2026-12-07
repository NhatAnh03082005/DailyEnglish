using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class InitialCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "practice_tests",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    slug = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    title = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    exam = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    part = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_tests", x => x.id);
                    table.CheckConstraint("ck_practice_tests_exam", "exam IN ('toeic', 'ielts')");
                    table.CheckConstraint("ck_practice_tests_part", "part BETWEEN 1 AND 7");
                });

            migrationBuilder.CreateTable(
                name: "practice_test_versions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    practice_test_id = table.Column<Guid>(type: "uuid", nullable: false),
                    version_number = table.Column<int>(type: "integer", nullable: false),
                    suggested_minutes = table.Column<int>(type: "integer", nullable: false),
                    published_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_test_versions", x => x.id);
                    table.CheckConstraint("ck_test_versions_minutes", "suggested_minutes > 0");
                    table.CheckConstraint("ck_test_versions_number", "version_number > 0");
                    table.ForeignKey(
                        name: "FK_practice_test_versions_practice_tests_practice_test_id",
                        column: x => x.practice_test_id,
                        principalTable: "practice_tests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "practice_questions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    practice_test_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    prompt = table.Column<string>(type: "text", nullable: false),
                    correct_label = table.Column<string>(type: "character varying(1)", maxLength: 1, nullable: false),
                    explanation = table.Column<string>(type: "text", nullable: false),
                    vocabulary_lemma = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_questions", x => x.id);
                    table.CheckConstraint("ck_practice_questions_correct_label", "correct_label IN ('A', 'B', 'C', 'D')");
                    table.CheckConstraint("ck_practice_questions_position", "position > 0");
                    table.ForeignKey(
                        name: "FK_practice_questions_practice_test_versions_practice_test_ver~",
                        column: x => x.practice_test_version_id,
                        principalTable: "practice_test_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "practice_options",
                columns: table => new
                {
                    practice_question_id = table.Column<Guid>(type: "uuid", nullable: false),
                    label = table.Column<string>(type: "character varying(1)", maxLength: 1, nullable: false),
                    text = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_options", x => new { x.practice_question_id, x.label });
                    table.CheckConstraint("ck_practice_options_label", "label IN ('A', 'B', 'C', 'D')");
                    table.ForeignKey(
                        name: "FK_practice_options_practice_questions_practice_question_id",
                        column: x => x.practice_question_id,
                        principalTable: "practice_questions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_practice_questions_practice_test_version_id_position",
                table: "practice_questions",
                columns: new[] { "practice_test_version_id", "position" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_practice_test_versions_practice_test_id_version_number",
                table: "practice_test_versions",
                columns: new[] { "practice_test_id", "version_number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_practice_tests_exam_part",
                table: "practice_tests",
                columns: new[] { "exam", "part" });

            migrationBuilder.CreateIndex(
                name: "IX_practice_tests_slug",
                table: "practice_tests",
                column: "slug",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "practice_options");

            migrationBuilder.DropTable(
                name: "practice_questions");

            migrationBuilder.DropTable(
                name: "practice_test_versions");

            migrationBuilder.DropTable(
                name: "practice_tests");
        }
    }
}
