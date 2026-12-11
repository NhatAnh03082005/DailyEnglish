using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PublishedToeicVocabularyStudy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "SetId",
                table: "word_quizzes",
                type: "uuid",
                nullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "SourceQuestionId",
                table: "learner_words",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AlterColumn<Guid>(
                name: "SourceAttemptId",
                table: "learner_words",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AddColumn<Guid>(
                name: "SourceSetId",
                table: "learner_words",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_word_quizzes_SetId",
                table: "word_quizzes",
                column: "SetId");

            migrationBuilder.CreateIndex(
                name: "IX_learner_words_SourceSetId",
                table: "learner_words",
                column: "SourceSetId");

            migrationBuilder.AddForeignKey(
                name: "FK_learner_words_vocabulary_sets_SourceSetId",
                table: "learner_words",
                column: "SourceSetId",
                principalTable: "vocabulary_sets",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_word_quizzes_vocabulary_sets_SetId",
                table: "word_quizzes",
                column: "SetId",
                principalTable: "vocabulary_sets",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM learner_words WHERE "SourceSetId" IS NOT NULL)
                        OR EXISTS (SELECT 1 FROM word_quizzes WHERE "SetId" IS NOT NULL) THEN
                        RAISE EXCEPTION 'Cannot downgrade while saved words or quizzes from published vocabulary sets exist.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropForeignKey(
                name: "FK_learner_words_vocabulary_sets_SourceSetId",
                table: "learner_words");

            migrationBuilder.DropForeignKey(
                name: "FK_word_quizzes_vocabulary_sets_SetId",
                table: "word_quizzes");

            migrationBuilder.DropIndex(
                name: "IX_word_quizzes_SetId",
                table: "word_quizzes");

            migrationBuilder.DropIndex(
                name: "IX_learner_words_SourceSetId",
                table: "learner_words");

            migrationBuilder.DropColumn(
                name: "SetId",
                table: "word_quizzes");

            migrationBuilder.DropColumn(
                name: "SourceSetId",
                table: "learner_words");

            migrationBuilder.AlterColumn<Guid>(
                name: "SourceQuestionId",
                table: "learner_words",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "SourceAttemptId",
                table: "learner_words",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);
        }
    }
}
