using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class EtlReviewAndPublication : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "PublishedBy",
                table: "etl_jobs",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RejectionReason",
                table: "etl_jobs",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ReviewedAt",
                table: "etl_jobs",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ReviewedBy",
                table: "etl_jobs",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "etl_publications",
                columns: table => new
                {
                    ContentHash = table.Column<string>(type: "text", nullable: false),
                    VersionId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_etl_publications", x => x.ContentHash);
                    table.ForeignKey(
                        name: "FK_etl_publications_etl_staging_ContentHash",
                        column: x => x.ContentHash,
                        principalTable: "etl_staging",
                        principalColumn: "ContentHash",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_etl_publications_practice_test_versions_VersionId",
                        column: x => x.VersionId,
                        principalTable: "practice_test_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_etl_publications_VersionId",
                table: "etl_publications",
                column: "VersionId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "etl_publications");

            migrationBuilder.DropColumn(
                name: "PublishedBy",
                table: "etl_jobs");

            migrationBuilder.DropColumn(
                name: "RejectionReason",
                table: "etl_jobs");

            migrationBuilder.DropColumn(
                name: "ReviewedAt",
                table: "etl_jobs");

            migrationBuilder.DropColumn(
                name: "ReviewedBy",
                table: "etl_jobs");
        }
    }
}
