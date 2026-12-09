using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class VocabularySets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vocabulary_sets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedBy = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Exam = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    Title = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Description = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false),
                    Revision = table.Column<int>(type: "integer", nullable: false),
                    PublishedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    PublishedBy = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vocabulary_sets", x => x.Id);
                    table.CheckConstraint("ck_vocab_set_exam", "\"Exam\" IN ('toeic', 'ielts')");
                    table.CheckConstraint("ck_vocab_set_publication", "(\"PublishedAt\" IS NULL) = (\"PublishedBy\" IS NULL)");
                    table.CheckConstraint("ck_vocab_set_revision", "\"Revision\" > 0");
                    table.ForeignKey(
                        name: "FK_vocabulary_sets_AspNetUsers_CreatedBy",
                        column: x => x.CreatedBy,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vocabulary_sets_AspNetUsers_PublishedBy",
                        column: x => x.PublishedBy,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "vocabulary_set_items",
                columns: table => new
                {
                    SetId = table.Column<Guid>(type: "uuid", nullable: false),
                    OccurrenceId = table.Column<Guid>(type: "uuid", nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vocabulary_set_items", x => new { x.SetId, x.OccurrenceId });
                    table.CheckConstraint("ck_vocab_set_item_position", "\"Position\" BETWEEN 1 AND 50");
                    table.ForeignKey(
                        name: "FK_vocabulary_set_items_vocabulary_occurrences_OccurrenceId",
                        column: x => x.OccurrenceId,
                        principalTable: "vocabulary_occurrences",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vocabulary_set_items_vocabulary_sets_SetId",
                        column: x => x.SetId,
                        principalTable: "vocabulary_sets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_set_items_OccurrenceId",
                table: "vocabulary_set_items",
                column: "OccurrenceId");

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_set_items_SetId_Position",
                table: "vocabulary_set_items",
                columns: new[] { "SetId", "Position" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_sets_CreatedBy",
                table: "vocabulary_sets",
                column: "CreatedBy");

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_sets_Exam_PublishedAt_Id",
                table: "vocabulary_sets",
                columns: new[] { "Exam", "PublishedAt", "Id" });

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_sets_PublishedBy",
                table: "vocabulary_sets",
                column: "PublishedBy");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vocabulary_set_items");

            migrationBuilder.DropTable(
                name: "vocabulary_sets");
        }
    }
}
