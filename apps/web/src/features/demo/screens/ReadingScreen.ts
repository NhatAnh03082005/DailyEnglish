import type { Exam } from "../mock/types";
import { escape } from "../view-helpers";

export function readingPassage(passage: string, exam: Exam) {
  return `<article class="card passage-card"><div class="passage-head"><span class="tag ${exam}">Reading Passage</span></div><div class="passage-body"><h2>Đoạn đọc mẫu</h2><p>${escape(passage)}</p></div></article>`;
}
