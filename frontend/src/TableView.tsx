import { useMemo, useState } from "react";
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Column,
  type FilterFn,
  type SortingFn,
} from "@tanstack/react-table";

export interface TableData {
  columns: string[];
  rows: string[][];
  total: number;
  /** Per row, the number each cell sorts by (null in text columns). Missing when no column holds numbers. */
  keys?: (number | null)[][];
}

interface Row {
  cells: string[];
  keys?: (number | null)[];
}

const PAGE_SIZES = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 25;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const byText: SortingFn<Row> = (a, b, id) => collator.compare(a.getValue<string>(id), b.getValue<string>(id));

const anyCellContains: FilterFn<Row> = (row, _id, query: string) => {
  const needle = query.toLowerCase();
  return row.original.cells.some((cell) => cell.toLowerCase().includes(needle));
};

function columnsOf(table: TableData): ColumnDef<Row>[] {
  return table.columns.map((header, i) => {
    const numeric = table.keys?.some((row) => row[i] !== null) ?? false;
    return {
      id: String(i),
      header,
      meta: { numeric },
      ...(numeric
        ? { accessorFn: (row: Row) => row.keys?.[i] ?? undefined, sortUndefined: "last" as const, sortDescFirst: false }
        : { accessorFn: (row: Row) => row.cells[i], sortingFn: byText }),
    };
  });
}

function isNumeric(column: Column<Row, unknown>): boolean {
  return (column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric ?? false;
}

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

/** A sequence as a table: click a header to sort, and long tables get a search box and pages. */
export function TableView({ table }: { table: TableData }) {
  const data = useMemo<Row[]>(() => table.rows.map((cells, r) => ({ cells, keys: table.keys?.[r] })), [table]);
  const columns = useMemo(() => columnsOf(table), [table]);
  const [search, setSearch] = useState("");
  const paged = data.length > DEFAULT_PAGE_SIZE;

  const grid = useReactTable({
    data,
    columns,
    state: { globalFilter: paged ? search : "" },
    initialState: { pagination: { pageIndex: 0, pageSize: DEFAULT_PAGE_SIZE } },
    globalFilterFn: anyCellContains,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const shown = grid.getFilteredRowModel().rows.length;
  const rows = paged ? grid.getRowModel().rows : grid.getPrePaginationRowModel().rows;
  const { pageIndex } = grid.getState().pagination;

  return (
    <div className="table-wrap">
      {paged && (
        <input
          className="table-search"
          type="search"
          placeholder="Search"
          aria-label="Search the table"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      <div className="table-scroll">
        <table className="output-table">
          <thead>
            {grid.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th key={header.id} className={isNumeric(header.column) ? "num" : undefined} aria-sort={sorted ? ARIA_SORT[sorted] : undefined}>
                      <button type="button" className="table-sort" onClick={header.column.getToggleSortingHandler()} title="Sort">
                        {String(header.column.columnDef.header)}
                        <span className="table-sort-arrow" aria-hidden="true">
                          {sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : ""}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={isNumeric(cell.column) ? "num" : undefined}>
                    {row.original.cells[Number(cell.column.id)]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-note">
        {paged && (
          <span className="table-pager">
            <button type="button" onClick={() => grid.firstPage()} disabled={!grid.getCanPreviousPage()} aria-label="First page">«</button>
            <button type="button" onClick={() => grid.previousPage()} disabled={!grid.getCanPreviousPage()} aria-label="Previous page">‹</button>
            <span>
              Page {pageIndex + 1} of {Math.max(grid.getPageCount(), 1)}
            </span>
            <button type="button" onClick={() => grid.nextPage()} disabled={!grid.getCanNextPage()} aria-label="Next page">›</button>
            <button type="button" onClick={() => grid.lastPage()} disabled={!grid.getCanNextPage()} aria-label="Last page">»</button>
            <select aria-label="Rows per page" value={grid.getState().pagination.pageSize} onChange={(e) => grid.setPageSize(Number(e.target.value))}>
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </span>
        )}
        <span>{rowCount(table, shown)}</span>
      </div>
    </div>
  );
}

function rowCount(table: TableData, shown: number): string {
  const kept = table.rows.length;
  const filtered = shown < kept ? `${shown.toLocaleString()} of ` : "";
  if (table.total > kept) return `${filtered}${kept.toLocaleString()} rows shown, of ${table.total.toLocaleString()}`;
  return `${filtered}${kept.toLocaleString()} ${kept === 1 ? "row" : "rows"}`;
}
