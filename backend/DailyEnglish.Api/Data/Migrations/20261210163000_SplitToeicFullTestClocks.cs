using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace DailyEnglish.Api.Data.Migrations;

[DbContext(typeof(CatalogDbContext))]
[Migration("20261210163000_SplitToeicFullTestClocks")]
public sealed class SplitToeicFullTestClocks : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        UPDATE practice_attempts
        SET "ExpiresAt" = "ListeningCompletedAt" + interval '70 minutes'
        WHERE "SelectionKey" = 'full::0:0:' AND "SourceAttemptId" IS NULL AND "SubmittedAt" IS NULL
            AND ("ExpiresAt" IS NULL OR "ExpiresAt" > now());
        """);

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        UPDATE practice_attempts
        SET "ExpiresAt" = CASE WHEN "Mode" = 'simulation' THEN "StartedAt" + interval '120 minutes' END
        WHERE "SelectionKey" = 'full::0:0:' AND "SourceAttemptId" IS NULL AND "SubmittedAt" IS NULL;
        """);
}
