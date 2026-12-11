import { Fragment } from "react";
import type { ReadingPassage, ReadingTable } from "@/shared/api/generated/model";
import styles from "./PassageDocuments.module.css";

export function PassageDocuments({ passage }: { passage: Pick<ReadingPassage, "documents" | "tables"> }) {
  return <div className="reading-documents" lang="en">{passage.documents.map((document, index) =>
    <div className="reading-document" key={index}>
      <ReadingDocument text={document} tables={passage.tables?.filter(table => table.documentIndex === index) ?? []} />
    </div>)}</div>;
}

function ReadingDocument({ text, tables }: { text: string; tables: ReadingTable[] }) {
  if (!tables.length) return text;
  const blocks = tables.map((table, index) => {
    const previous = tables[index - 1];
    const before = text.slice(previous ? previous.start + previous.length : 0, table.start).trim();
    return <Fragment key={table.start}>
      {before && <div>{before}</div>}
      <DocumentTable table={table} />
    </Fragment>;
  });
  const last = tables[tables.length - 1];
  const after = text.slice(last.start + last.length).trim();
  return <div className={styles.blocks}>{blocks}{after && <div>{after}</div>}</div>;
}

function DocumentTable({ table }: { table: ReadingTable }) {
  const [first, ...rest] = table.rows;
  const headerRow = first.every(cell => cell.header);
  const minWidth = Math.max(...table.rows.map(row => row.reduce((sum, cell) => sum + cell.columnSpan, 0))) * 128;
  const renderRow = (row: ReadingTable["rows"][number], index: number) => <tr key={index}>{row.map((cell, column) => {
    const Element = cell.header ? "th" : "td";
    return <Element key={column} colSpan={cell.columnSpan} rowSpan={cell.rowSpan}
      className={cell.text.length <= 18 && !cell.text.includes("\n") ? styles.shortCell : undefined}>{cell.text}</Element>;
  })}</tr>;

  return <div className={styles.scroll} tabIndex={0} role="region" aria-label={table.caption || "Reading table"}>
    <table className={styles.table} style={{ minWidth }}>
      {table.caption && <caption>{table.caption}</caption>}
      {headerRow && <thead>{renderRow(first, 0)}</thead>}
      <tbody>{(headerRow ? rest : table.rows).map(renderRow)}</tbody>
    </table>
  </div>;
}
