import { useState, type ReactNode } from "react";
import type { Question } from "@/shared/api/generated/model";

import styles from "./IeltsAttemptWorkspace.module.css";

const matchingData = "application/x-dailyenglish-matching";

export function MatchingLayout({ id, options, disabled, children }: {
  id: string;
  options: Question["options"];
  disabled: boolean;
  children: ReactNode;
}) {
  return <div className={styles.matchingLayout}>
    <div className={styles.matchingColumns}>
      <section className={styles.matchingBank} aria-label="Matching options">
        <h3>Answer choices</h3>
        <ul>{options.map(option => <li key={option.id} draggable={!disabled}
          onDragStart={event => {
            event.dataTransfer.effectAllowed = "copy";
            event.dataTransfer.setData(matchingData, id + ":" + option.id);
          }}>
          <strong>{option.label}</strong>
          <span>{option.text}</span>
        </li>)}</ul>
      </section>
      <div className={styles.matchingTasks}>{children}</div>
    </div>
  </div>;
}

export function MatchingAnswer({ bank, question, value, disabled, inline, label, choose }: {
  bank: string;
  question: Question;
  value: string;
  disabled: boolean;
  inline: boolean;
  label: string;
  choose: (id: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const selected = question.options.find(option => option.id === value);
  return <span className={styles.matchingSlot} data-drag-over={dragOver && !disabled}
    onDragOver={event => {
      if (disabled || !event.dataTransfer.types.includes(matchingData)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setDragOver(true);
    }}
    onDragLeave={() => setDragOver(false)}
    onDrop={event => {
      setDragOver(false);
      if (disabled) return;
      const data = event.dataTransfer.getData(matchingData);
      if (!data.startsWith(bank + ":")) return;
      const id = data.slice(bank.length + 1);
      if (!question.options.some(option => option.id === id)) return;
      event.preventDefault();
      choose(id);
    }}>
    <select className={styles.select} aria-label={label} title={selected?.text} data-answered={Boolean(selected)}
      value={value} disabled={disabled} onChange={event => choose(event.currentTarget.value)}>
      <option value="">{inline ? "Select" : "Drop or select an answer"}</option>
      {question.options.map(option => <option key={option.id} value={option.id}>{option.label}. {option.text}</option>)}
    </select>
  </span>;
}
