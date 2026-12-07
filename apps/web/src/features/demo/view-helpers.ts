import type { Exam } from "./mock/types";

export type ViewTools = {
  shell: (content: string, className?: string) => string;
  icon: (name: string, size?: number) => string;
  studyTop: (percent: number, count: string) => string;
  petSvg: () => string;
};

export function escape(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export function button(label: string, action: string, value = "", className = "btn", disabled = false, ariaLabel = "") {
  return `<button type="button" class="${className}" data-mock="${action}" data-value="${escape(value)}"${disabled ? " disabled" : ""}${ariaLabel ? ` aria-label="${escape(ariaLabel)}"` : ""}>${label}</button>`;
}

export function progress(value: number) {
  return `<div class="bar-track"><i style="width:${Math.max(0, Math.min(100, value))}%"></i></div>`;
}

export function dateLabel(value: number) {
  return new Date(value).toLocaleDateString("vi-VN");
}

export function heading(label: string, title: string, description: string, actions = "") {
  return `<header class="page-head"><div><p class="eyebrow">${label}</p><h1>${escape(title)}</h1><p>${description}</p></div><div class="page-actions">${actions}</div></header>`;
}

export const letters = ["A", "B", "C", "D"];
export const primary = (exam: Exam) => exam === "ielts" ? "btn btn-red" : "btn btn-primary";

export function weekStart(offset = 0) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7 + offset * 7);
  return start.getTime();
}
