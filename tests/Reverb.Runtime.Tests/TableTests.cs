using System.ComponentModel;
using System.Text.Json;

namespace Reverb.Runtime.Tests;

public class TableTests
{
    sealed record Row(string Name, string[] Tags, List<int> Numbers);

    sealed record Order(string Customer, decimal? Total, DateOnly Date, object Note);

    sealed record Labeled([property: DisplayName("Customer name")] string Name);

    [Fact]
    public void A_list_in_a_table_cell_shows_its_items()
    {
        var table = TextFormatter.Table(new[] { new Row("a", ["x", "y"], [.. Enumerable.Range(1, 12)]), new Row("b", [], [1]) })!;
        Assert.Equal(["a", "x, y", "1, 2, 3, 4, 5, 6, 7, 8, 9, 10, … (12 in all)"], table.Rows[0]);
        Assert.Equal(["b", "(empty)", "1"], table.Rows[1]);
    }

    [Fact]
    public void Number_and_date_columns_sort_by_their_value_and_other_columns_by_their_text()
    {
        var table = TextFormatter.Table(new[]
        {
            new Order("a", 1234.5m, new DateOnly(2026, 1, 2), 1),
            new Order("b", null, new DateOnly(2025, 12, 31), "x"),
        })!;

        Assert.Equal([null, 1234.5, new DateOnly(2026, 1, 2).DayNumber, null], table.SortKeys[0]);
        Assert.Equal([null, null, new DateOnly(2025, 12, 31).DayNumber, null], table.SortKeys[1]);
    }

    [Fact]
    public void A_table_without_number_columns_has_no_sort_keys()
    {
        var table = TextFormatter.Table(new[] { "a", "b" })!;
        Assert.Empty(table.SortKeys);
        Assert.DoesNotContain("\"keys\"", Formatters.Format(new[] { "a", "b" }).Data[Output.Table]);
    }

    [Fact]
    public void Sort_keys_are_written_next_to_the_rows()
    {
        var json = Formatters.Format(new[] { 3, 1 }).Data[Output.Table];
        var keys = JsonDocument.Parse(json).RootElement.GetProperty("keys");
        Assert.Equal("[[3],[1]]", keys.GetRawText());
    }

    [Fact]
    public void Infinity_and_nan_sort_keys_stay_valid_json()
    {
        var json = Formatters.Format(new[] { double.PositiveInfinity, double.NaN }).Data[Output.Table];
        var keys = JsonDocument.Parse(json).RootElement.GetProperty("keys");
        Assert.Equal(double.MaxValue, keys[0][0].GetDouble());
        Assert.Equal(JsonValueKind.Null, keys[1][0].ValueKind);
    }

    [Fact]
    public void A_display_name_is_the_column_header()
    {
        var table = TextFormatter.Table(new[] { new Labeled("Ada") })!;
        Assert.Equal(["Customer name"], table.Columns);
        Assert.StartsWith("Customer name", TextFormatter.Format(new[] { new Labeled("Ada") }));
    }
}
