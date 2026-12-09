using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace DailyEnglish.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class VocabularySources : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "vocabulary_indexed_at",
                table: "practice_test_versions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EntryLemma",
                table: "learner_words",
                type: "character varying(100)",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SourceOccurrenceId",
                table: "learner_words",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "vocabulary_entries",
                columns: table => new
                {
                    Lemma = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Meaning = table.Column<string>(type: "text", nullable: false),
                    Phonetic = table.Column<string>(type: "text", nullable: false),
                    Definition = table.Column<string>(type: "text", nullable: true),
                    PartOfSpeech = table.Column<string>(type: "text", nullable: true),
                    Example = table.Column<string>(type: "text", nullable: true),
                    PronunciationUrl = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vocabulary_entries", x => x.Lemma);
                });

            migrationBuilder.CreateTable(
                name: "vocabulary_occurrences",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TestVersionId = table.Column<Guid>(type: "uuid", nullable: false),
                    EntryLemma = table.Column<string>(type: "character varying(100)", nullable: false),
                    Kind = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    QuestionId = table.Column<Guid>(type: "uuid", nullable: true),
                    PassageId = table.Column<Guid>(type: "uuid", nullable: true),
                    ClipId = table.Column<Guid>(type: "uuid", nullable: true),
                    Segment = table.Column<int>(type: "integer", nullable: false),
                    Context = table.Column<string>(type: "text", nullable: false),
                    Frequency = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vocabulary_occurrences", x => x.Id);
                    table.CheckConstraint("ck_vocab_occurrence_counts", "\"Segment\" > 0 AND \"Frequency\" > 0");
                    table.CheckConstraint("ck_vocab_occurrence_source", "(\"Kind\" = 'question' AND \"QuestionId\" IS NOT NULL AND \"PassageId\" IS NULL AND \"ClipId\" IS NULL) OR\n(\"Kind\" = 'passage' AND \"QuestionId\" IS NULL AND \"PassageId\" IS NOT NULL AND \"ClipId\" IS NULL) OR\n(\"Kind\" = 'transcript' AND \"QuestionId\" IS NULL AND \"PassageId\" IS NULL AND \"ClipId\" IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_vocabulary_occurrences_practice_listening_clips_TestVersion~",
                        columns: x => new { x.TestVersionId, x.ClipId },
                        principalTable: "practice_listening_clips",
                        principalColumns: new[] { "practice_test_version_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vocabulary_occurrences_practice_passages_TestVersionId_Pass~",
                        columns: x => new { x.TestVersionId, x.PassageId },
                        principalTable: "practice_passages",
                        principalColumns: new[] { "practice_test_version_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vocabulary_occurrences_practice_questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "practice_questions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vocabulary_occurrences_practice_test_versions_TestVersionId",
                        column: x => x.TestVersionId,
                        principalTable: "practice_test_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vocabulary_occurrences_vocabulary_entries_EntryLemma",
                        column: x => x.EntryLemma,
                        principalTable: "vocabulary_entries",
                        principalColumn: "Lemma",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "vocabulary_entries",
                columns: new[] { "Lemma", "Definition", "Example", "Meaning", "PartOfSpeech", "Phonetic", "PronunciationUrl" },
                values: new object[,]
                {
                    { "apron", "A garment worn over clothes to protect them.", "Bring an apron to the workshop.", "tạp dề", "noun", "/ˈeɪprən/", null },
                    { "canopy", "The upper layer formed by the branches and leaves of trees.", "The canopy shaded the pavement.", "tán cây", "noun", "/ˈkænəpi/", null },
                    { "cardboard", "Thick, stiff paper used for packaging.", "We packed the samples in cardboard boxes.", "bìa cứng", "noun", "/ˈkɑːrdbɔːrd/", null },
                    { "ceramics", "Objects made from fired clay or the craft of making them.", "She signed up for a ceramics class.", "đồ gốm, nghề làm gốm", "noun", "/səˈræmɪks/", null },
                    { "confirmation", "A message or document that proves an arrangement is agreed.", "Keep your order confirmation.", "sự xác nhận, giấy xác nhận", "noun", "/ˌkɑːnfərˈmeɪʃən/", null },
                    { "coordinator", "A person who organizes people or activities.", "The coordinator sent out the schedule.", "điều phối viên", "noun", "/koʊˈɔːrdɪneɪtər/", null },
                    { "deposit", "Money paid in advance to reserve something.", "Please pay a deposit to hold your reservation.", "tiền đặt cọc", "noun", "/dɪˈpɑːzɪt/", null },
                    { "dispatch", "The work of organizing and sending deliveries.", "Call dispatch before you leave.", "bộ phận điều phối giao hàng", "noun", "/dɪˈspætʃ/", null },
                    { "dock", "A place where goods are loaded or unloaded.", "The truck backed up to the loading dock.", "bến bốc dỡ hàng", "noun", "/dɑːk/", null },
                    { "driver", "A person who drives a vehicle.", "The driver waited outside the warehouse.", "tài xế", "noun", "/ˈdraɪvər/", null },
                    { "entrance", "A place where people enter a building or area.", "Use the north entrance.", "lối vào", "noun", "/ˈentrəns/", null },
                    { "gardener", "A person who takes care of a garden.", "The gardener planted the seeds in spring.", "người làm vườn", "noun", "/ˈɡɑːrdənər/", null },
                    { "interim", "Existing for a short time until something permanent is ready.", "The team proposed an interim solution.", "tạm thời", "adjective", "/ˈɪntərɪm/", null },
                    { "inventory", "A list of goods or assets held by an organization.", "The store updates its inventory every week.", "danh mục hàng tồn hoặc tài sản", "noun", "/ˈɪnvəntɔːri/", null },
                    { "pedestrian", "A person travelling on foot.", "The new crossing makes the road safer for pedestrians.", "người đi bộ", "noun", "/pəˈdestriən/", null },
                    { "pickup", "The act of collecting an item from a specified place.", "Your order is ready for pickup.", "việc đến nhận hàng", "noun", "/ˈpɪkʌp/", null },
                    { "radiation", "Energy that moves through space as waves or particles.", "The sensors measured solar radiation.", "bức xạ", "noun", "/ˌreɪdiˈeɪʃən/", null },
                    { "refund", "Money returned to a customer.", "She requested a refund.", "khoản tiền hoàn lại", "noun", "/ˈriːfʌnd/", null },
                    { "register", "To enter your name on an official list.", "Visitors must register at the desk.", "đăng ký", "verb", "/ˈredʒɪstər/", null },
                    { "registration", "The act of signing up for an event or service.", "Registration opens on Monday.", "việc ghi danh", "noun", "/ˌredʒɪˈstreɪʃən/", null },
                    { "reservation", "An arrangement to have a place or service held for you.", "I have a reservation for two.", "việc đặt chỗ", "noun", "/ˌrezərˈveɪʃən/", null },
                    { "revised", "Changed after a review.", "The team approved the revised schedule.", "đã được chỉnh sửa", "adjective", "/rɪˈvaɪzd/", null },
                    { "seed", "The part of a plant from which a new plant can grow.", "The volunteers collected seeds from the garden.", "hạt giống", "noun", "/siːd/", null },
                    { "stack", "To put objects on top of one another.", "Please stack the boxes by the door.", "xếp chồng", "verb", "/stæk/", null },
                    { "supplier", "A person or company that provides goods or services.", "The department chose a new supplier.", "nhà cung cấp", "noun", "/səˈplaɪər/", null },
                    { "surname", "The part of a name shared by members of a family.", "Write your surname on the form.", "họ", "noun", "/ˈsɜːrneɪm/", null },
                    { "variety", "A particular type of a plant or other thing.", "This variety of tomato grows well in shade.", "giống hoặc chủng loại", "noun", "/vəˈraɪəti/", null },
                    { "warehouse", "A building used to store goods.", "The shipment arrived at the warehouse.", "nhà kho", "noun", "/ˈwerhaʊs/", null },
                    { "workshop", "A class in which people learn by doing an activity.", "The workshop starts at ten.", "buổi học thực hành", "noun", "/ˈwɜːrkʃɑːp/", null }
                });

            migrationBuilder.Sql("""
                UPDATE learner_words AS word
                SET "EntryLemma" = entry."Lemma"
                FROM vocabulary_entries AS entry
                WHERE entry."Lemma" = word."Lemma"
                """);

            migrationBuilder.CreateIndex(
                name: "IX_learner_words_EntryLemma",
                table: "learner_words",
                column: "EntryLemma");

            migrationBuilder.CreateIndex(
                name: "IX_learner_words_SourceOccurrenceId",
                table: "learner_words",
                column: "SourceOccurrenceId");

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_occurrences_EntryLemma",
                table: "vocabulary_occurrences",
                column: "EntryLemma");

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_occurrences_QuestionId",
                table: "vocabulary_occurrences",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_occurrences_TestVersionId_ClipId_Segment_EntryLe~",
                table: "vocabulary_occurrences",
                columns: new[] { "TestVersionId", "ClipId", "Segment", "EntryLemma" },
                unique: true,
                filter: "\"ClipId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_occurrences_TestVersionId_Kind_EntryLemma",
                table: "vocabulary_occurrences",
                columns: new[] { "TestVersionId", "Kind", "EntryLemma" });

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_occurrences_TestVersionId_PassageId_Segment_Entr~",
                table: "vocabulary_occurrences",
                columns: new[] { "TestVersionId", "PassageId", "Segment", "EntryLemma" },
                unique: true,
                filter: "\"PassageId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_occurrences_TestVersionId_QuestionId_Segment_Ent~",
                table: "vocabulary_occurrences",
                columns: new[] { "TestVersionId", "QuestionId", "Segment", "EntryLemma" },
                unique: true,
                filter: "\"QuestionId\" IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_learner_words_vocabulary_entries_EntryLemma",
                table: "learner_words",
                column: "EntryLemma",
                principalTable: "vocabulary_entries",
                principalColumn: "Lemma",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_learner_words_vocabulary_occurrences_SourceOccurrenceId",
                table: "learner_words",
                column: "SourceOccurrenceId",
                principalTable: "vocabulary_occurrences",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_learner_words_vocabulary_entries_EntryLemma",
                table: "learner_words");

            migrationBuilder.DropForeignKey(
                name: "FK_learner_words_vocabulary_occurrences_SourceOccurrenceId",
                table: "learner_words");

            migrationBuilder.DropTable(
                name: "vocabulary_occurrences");

            migrationBuilder.DropTable(
                name: "vocabulary_entries");

            migrationBuilder.DropIndex(
                name: "IX_learner_words_EntryLemma",
                table: "learner_words");

            migrationBuilder.DropIndex(
                name: "IX_learner_words_SourceOccurrenceId",
                table: "learner_words");

            migrationBuilder.DropColumn(
                name: "vocabulary_indexed_at",
                table: "practice_test_versions");

            migrationBuilder.DropColumn(
                name: "EntryLemma",
                table: "learner_words");

            migrationBuilder.DropColumn(
                name: "SourceOccurrenceId",
                table: "learner_words");
        }
    }
}
