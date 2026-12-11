import type { ReactNode } from "react";
import { stripSourceDirections } from "./IeltsSourceGroups";

export const mapInstructions = /\r?\nNhập chữ cái tương ứng trên bản đồ\.$/;
export const headingPrompt = /^Chọn tiêu đề cho đoạn ([A-Z])\.$/;

export function completionPrompt(prompt: string) {
  const match = /\r?\n((?:Điền từ|Chọn từ) cho chỗ trống \[(\d+)\]\.)$/.exec(prompt.trim());
  if (!match) return null;
  return { context: prompt.trim().slice(0, match.index), instruction: match[1], blank: Number(match[2]) };
}

export function completionDirections(context: string) {
  const lines = context.split(/\r?\n/);
  const first = lines.findIndex(line => line.trim());
  if (first < 0) return { directions: "", title: "", body: context };
  let start = first;
  while (/^(?:Complete the |Write (?:NO|ONE|TWO|THREE|A NUMBER)|Choose (?:NO|ONE|TWO|THREE)|Label the |Select the )/i.test(lines[start]?.trimStart() ?? "") &&
    !/\[\d+\]| \| /.test(lines[start])) start++;
  const directions = lines.slice(first, start).map(line => line.trim()).join(" ");
  while (lines[start] !== undefined && !lines[start].trim()) start++;
  const heading = lines[start]?.trim() ?? "";
  const next = lines.slice(start + 1).find(line => line.trim());
  const hasTitle = heading.length > 0 && heading.length <= 110 && !/\[\d+\]| \| /.test(heading) &&
    Boolean(next?.includes(" | ") || /^\s*[-•]\s/.test(next ?? ""));
  return { directions, title: hasTitle ? heading : "", body: lines.slice(start + Number(hasTitle)).join("\n") };
}

export function CompletionContext({ text, renderText = value => value, english = false }: {
  text: string; renderText?: (text: string) => ReactNode; english?: boolean;
}) {
  const lines = text.split(/\r?\n/);
  const contentLines = lines.filter(line => line.trim());
  if (contentLines.length && contentLines.every(line => /^\s*[-•]\s/.test(line))) {
    return <ul className="completion-notes" lang="en">
      {contentLines.map((line, index) => <li key={index}>{renderText(line.replace(/^\s*[-•]\s+/, ""))}</li>)}
    </ul>;
  }

  const start = lines.findIndex(line => line.includes(" | "));
  if (start === -1) return <div className="completion-table-text" lang="en">{renderText(text)}</div>;
  const cells = (line: string) => line.split(" | ").map(cell => cell.trim());
  const header = cells(lines[start]);
  const rows: string[][] = [header];
  let end = start + 1;
  while (end < lines.length) {
    const offset = lines.slice(end).findIndex(line => line.includes(" | "));
    if (offset === -1 || (rows.length === 1 && lines.slice(end, end + offset).some(line => line.trim()))) break;

    // A separator can occur on a later line when an imported cell contains a line break.
    let rowEnd = end + offset + 1;
    let columns = cells(lines[rowEnd - 1]);
    while (columns.length < header.length && rowEnd < lines.length && cells(lines[rowEnd]).length < header.length) {
      rowEnd++;
      columns = cells(lines.slice(end + offset, rowEnd).join("\n"));
    }
    if (columns.length !== header.length) break;

    if (offset && rows.length > 1) rows.at(-1)![header.length - 1] += "\n" + lines.slice(end, end + offset).join("\n");
    rows.push(columns);
    end = rowEnd;
  }

  if (rows.length === 1) return <div className="completion-table-text" lang="en">{renderText(text)}</div>;
  while (/^\s*[-•]\s/.test(lines[end] ?? "")) rows.at(-1)![header.length - 1] += "\n" + lines[end++];

  const before = lines.slice(0, start).join("\n");
  const after = lines.slice(end).join("\n");
  return <div lang="en">
    {before && <div className="completion-table-text">{renderText(before)}</div>}
    <div className="completion-table-scroll" tabIndex={0} role="region" aria-label={english ? "Table to complete" : "Bảng thông tin cần điền"}>
      <table className="completion-table">
        <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, column) => {
          const Cell = index === 0 && !/\[\d+\]/.test(header.join("")) ? "th" : "td";
          return <Cell key={column} scope={Cell === "th" ? "col" : undefined}>{renderText(cell)}</Cell>;
        })}</tr>)}</tbody>
      </table>
    </div>
    {after && <div className="completion-table-text">{renderText(after)}</div>}
  </div>;
}

export function PracticeQuestionPrompt({ prompt, sourceDirections, showContext = true }: {
  prompt: string; sourceDirections?: string; showContext?: boolean;
}) {
  const body = stripSourceDirections(prompt, sourceDirections);
  const completion = completionPrompt(body);
  if (!completion) {
    const stem = sourceDirections ? body.replace(mapInstructions, "").replace(headingPrompt, "Paragraph $1") : body;
    return stem ? <h2>{stem}</h2> : null;
  }
  const context = sourceDirections ? completionDirections(completion.context) : null;
  return <>
    <h2>{sourceDirections ? "Chỗ trống " + completion.blank : completion.instruction}</h2>
    {showContext && <>
      {context?.title && <p><strong>{context.title}</strong></p>}
      <CompletionContext text={context?.body ?? completion.context} />
    </>}
  </>;
}

