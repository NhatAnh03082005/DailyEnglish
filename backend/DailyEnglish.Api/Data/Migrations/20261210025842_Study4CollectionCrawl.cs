using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class Study4CollectionCrawl : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "Study4BatchId",
                table: "etl_jobs",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "Study4CaptureId",
                table: "etl_jobs",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Study4DiscoveredCount",
                table: "etl_jobs",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_etl_jobs_Study4BatchId",
                table: "etl_jobs",
                column: "Study4BatchId");

            migrationBuilder.AddForeignKey(
                name: "FK_etl_jobs_etl_jobs_Study4BatchId",
                table: "etl_jobs",
                column: "Study4BatchId",
                principalTable: "etl_jobs",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_etl_jobs_etl_jobs_Study4BatchId",
                table: "etl_jobs");

            migrationBuilder.DropIndex(
                name: "IX_etl_jobs_Study4BatchId",
                table: "etl_jobs");

            migrationBuilder.DropColumn(
                name: "Study4BatchId",
                table: "etl_jobs");

            migrationBuilder.DropColumn(
                name: "Study4CaptureId",
                table: "etl_jobs");

            migrationBuilder.DropColumn(
                name: "Study4DiscoveredCount",
                table: "etl_jobs");
        }
    }
}
