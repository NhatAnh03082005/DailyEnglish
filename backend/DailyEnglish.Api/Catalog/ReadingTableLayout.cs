using System.Text.Json;
using System.Text.Json.Serialization;

namespace DailyEnglish.Api.Catalog;

internal sealed record ReadingTable(int DocumentIndex, int Start, int Length, ReadingTableCell[][] Rows,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Caption = null);

internal sealed record ReadingTableCell(string Text, bool Header, int ColumnSpan, int RowSpan);

internal static class ReadingTableLayout
{
    private static readonly JsonSerializerOptions Format = new(JsonSerializerDefaults.Web);

    public static string? Write(ReadingTable[]? tables) => tables is null ? null : JsonSerializer.Serialize(tables, Format);

    public static ReadingTable[]? Read(string? json) => json is null ? null : JsonSerializer.Deserialize<ReadingTable[]>(json, Format);

    public static bool Valid(string[]? documents, ReadingTable[]? tables)
    {
        if (tables is null) return true;
        if (documents is null || tables.Length is < 1 or > 24) return false;
        var ends = new int[documents.Length];
        foreach (var table in tables)
        {
            if (table is null || table.DocumentIndex < 0 || table.DocumentIndex >= documents.Length || table.Length < 1 ||
                table.Start < ends[table.DocumentIndex] || table.Start > documents[table.DocumentIndex].Length - table.Length ||
                table.Caption is { Length: > 2000 } || table.Rows is not { Length: > 0 and <= 150 } ||
                table.Rows.Any(row => row is not { Length: > 0 and <= 30 } || row.Any(cell =>
                    cell is null || cell.Text is null || cell.Text.Length > 12000 || cell.Text.Contains('\0') ||
                    cell.ColumnSpan is < 1 or > 30 || cell.RowSpan is < 1 or > 150))) return false;
            ends[table.DocumentIndex] = table.Start + table.Length;
        }
        return true;
    }
}
