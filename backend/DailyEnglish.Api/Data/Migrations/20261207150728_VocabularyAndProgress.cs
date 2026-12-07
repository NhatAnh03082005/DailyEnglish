using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class VocabularyAndProgress : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "learner_words",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Exam = table.Column<string>(type: "text", nullable: false),
                    Lemma = table.Column<string>(type: "text", nullable: false),
                    Meaning = table.Column<string>(type: "text", nullable: false),
                    Phonetic = table.Column<string>(type: "text", nullable: false),
                    Context = table.Column<string>(type: "text", nullable: false),
                    SourceAttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    SourceQuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    SourceTitle = table.Column<string>(type: "text", nullable: false),
                    SavedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    DueAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    MemoryStatus = table.Column<string>(type: "text", nullable: false),
                    CorrectStreak = table.Column<int>(type: "integer", nullable: false),
                    XpGranted = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_learner_words", x => x.Id);
                    table.ForeignKey(
                        name: "FK_learner_words_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_learner_words_practice_attempts_SourceAttemptId",
                        column: x => x.SourceAttemptId,
                        principalTable: "practice_attempts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_learner_words_practice_questions_SourceQuestionId",
                        column: x => x.SourceQuestionId,
                        principalTable: "practice_questions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "word_quizzes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Exam = table.Column<string>(type: "text", nullable: false),
                    DueOnly = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_word_quizzes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_word_quizzes_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "word_exercises",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    QuizId = table.Column<Guid>(type: "uuid", nullable: false),
                    WordId = table.Column<Guid>(type: "uuid", nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    Choices = table.Column<string[]>(type: "text[]", nullable: false),
                    CorrectIndex = table.Column<int>(type: "integer", nullable: false),
                    ChosenIndex = table.Column<int>(type: "integer", nullable: true),
                    MemoryAfter = table.Column<string>(type: "text", nullable: true),
                    DueAfter = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    AnsweredAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    AwardedXp = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_word_exercises", x => x.Id);
                    table.ForeignKey(
                        name: "FK_word_exercises_learner_words_WordId",
                        column: x => x.WordId,
                        principalTable: "learner_words",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_word_exercises_word_quizzes_QuizId",
                        column: x => x.QuizId,
                        principalTable: "word_quizzes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_learner_words_SourceAttemptId",
                table: "learner_words",
                column: "SourceAttemptId");

            migrationBuilder.CreateIndex(
                name: "IX_learner_words_SourceQuestionId",
                table: "learner_words",
                column: "SourceQuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_learner_words_UserId_Exam_DueAt",
                table: "learner_words",
                columns: new[] { "UserId", "Exam", "DueAt" });

            migrationBuilder.CreateIndex(
                name: "IX_learner_words_UserId_Exam_Lemma",
                table: "learner_words",
                columns: new[] { "UserId", "Exam", "Lemma" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_word_exercises_QuizId_Position",
                table: "word_exercises",
                columns: new[] { "QuizId", "Position" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_word_exercises_WordId",
                table: "word_exercises",
                column: "WordId");

            migrationBuilder.CreateIndex(
                name: "IX_word_quizzes_UserId",
                table: "word_quizzes",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "word_exercises");

            migrationBuilder.DropTable(
                name: "learner_words");

            migrationBuilder.DropTable(
                name: "word_quizzes");
        }
    }
}
