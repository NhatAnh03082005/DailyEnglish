using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class EtlStagingV2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "SchemaVersion",
                table: "etl_staging",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<Guid>(
                name: "ReplayOfJobId",
                table: "etl_jobs",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "etl_imported_snapshots",
                columns: table => new
                {
                    JobId = table.Column<Guid>(type: "uuid", nullable: false),
                    SourceUrl = table.Column<string>(type: "text", nullable: false),
                    ParserVersion = table.Column<string>(type: "text", nullable: false),
                    Sha256 = table.Column<string>(type: "text", nullable: false),
                    ObjectKey = table.Column<string>(type: "text", nullable: false),
                    Size = table.Column<int>(type: "integer", nullable: false),
                    ImportedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_etl_imported_snapshots", x => x.JobId);
                    table.ForeignKey(
                        name: "FK_etl_imported_snapshots_etl_jobs_JobId",
                        column: x => x.JobId,
                        principalTable: "etl_jobs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "etl_staged_tests",
                columns: table => new
                {
                    ContentHash = table.Column<string>(type: "text", nullable: false),
                    SourceTestId = table.Column<string>(type: "text", nullable: false),
                    PublishedVersionId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_etl_staged_tests", x => new { x.ContentHash, x.SourceTestId });
                    table.ForeignKey(
                        name: "FK_etl_staged_tests_etl_staging_ContentHash",
                        column: x => x.ContentHash,
                        principalTable: "etl_staging",
                        principalColumn: "ContentHash",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_etl_staged_tests_practice_test_versions_PublishedVersionId",
                        column: x => x.PublishedVersionId,
                        principalTable: "practice_test_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_etl_jobs_ReplayOfJobId",
                table: "etl_jobs",
                column: "ReplayOfJobId");

            migrationBuilder.CreateIndex(
                name: "IX_etl_staged_tests_PublishedVersionId",
                table: "etl_staged_tests",
                column: "PublishedVersionId");

            migrationBuilder.AddForeignKey(
                name: "FK_etl_jobs_etl_jobs_ReplayOfJobId",
                table: "etl_jobs",
                column: "ReplayOfJobId",
                principalTable: "etl_jobs",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_etl_jobs_etl_jobs_ReplayOfJobId",
                table: "etl_jobs");

            migrationBuilder.DropTable(
                name: "etl_imported_snapshots");

            migrationBuilder.DropTable(
                name: "etl_staged_tests");

            migrationBuilder.DropIndex(
                name: "IX_etl_jobs_ReplayOfJobId",
                table: "etl_jobs");

            migrationBuilder.DropColumn(
                name: "SchemaVersion",
                table: "etl_staging");

            migrationBuilder.DropColumn(
                name: "ReplayOfJobId",
                table: "etl_jobs");
        }
    }
}
