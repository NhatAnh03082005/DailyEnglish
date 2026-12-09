using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class LearnerGoals : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "learner_goals",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Exam = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    Target = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    Deadline = table.Column<DateOnly>(type: "date", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_learner_goals", x => new { x.UserId, x.Exam });
                    table.CheckConstraint("ck_learner_goals_target", "(\"Exam\" = 'toeic' AND \"Target\" BETWEEN 10 AND 990 AND mod(\"Target\", 5) = 0)\nOR (\"Exam\" = 'ielts' AND \"Target\" BETWEEN 0.5 AND 9 AND mod(\"Target\", 0.5) = 0)");
                    table.ForeignKey(
                        name: "FK_learner_goals_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "learner_goals");
        }
    }
}
