using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class LearnerLumi : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "lumi_unlocks",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ItemKey = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    UnlockedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_lumi_unlocks", x => new { x.UserId, x.ItemKey });
                    table.ForeignKey(
                        name: "FK_lumi_unlocks_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "learner_lumi",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Level = table.Column<int>(type: "integer", nullable: false),
                    EquippedItemKey = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_learner_lumi", x => x.UserId);
                    table.CheckConstraint("ck_lumi_level", "\"Level\" BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "FK_learner_lumi_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_learner_lumi_lumi_unlocks_UserId_EquippedItemKey",
                        columns: x => new { x.UserId, x.EquippedItemKey },
                        principalTable: "lumi_unlocks",
                        principalColumns: new[] { "UserId", "ItemKey" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_learner_lumi_UserId_EquippedItemKey",
                table: "learner_lumi",
                columns: new[] { "UserId", "EquippedItemKey" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "learner_lumi");

            migrationBuilder.DropTable(
                name: "lumi_unlocks");
        }
    }
}
