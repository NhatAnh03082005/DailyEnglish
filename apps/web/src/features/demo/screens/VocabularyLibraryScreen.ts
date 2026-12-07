import type { MockData } from "../mock/store";
import type { Exam } from "../mock/types";
import { words } from "../mock/vocabulary/data";
import { button, heading, primary, type ViewTools } from "../view-helpers";

function status(memory: MockData["vocabulary"][string]) {
  if (memory.correct >= 3) return ["Thành thạo", "green"];
  if (memory.correct > 0) return ["Đã nhớ", "toeic"];
  return memory.wrong ? ["Đang học", "gold"] : ["Chưa học", "violet"];
}

export function libraryView(exam: Exam, data: MockData, tools: ViewTools, filter: string, source: string) {
  const all = words.filter((word) => word.exam === exam && data.vocabulary[word.term]);
  const due = all.filter((word) => data.vocabulary[word.term].due <= Date.now());
  const remembered = all.filter((word) => data.vocabulary[word.term].correct > 0);
  const mastered = all.filter((word) => data.vocabulary[word.term].correct >= 3);
  const visible = all.filter((word) => {
    const memory = data.vocabulary[word.term];
    if (source === "listening" && !word.source.startsWith("Listening")) return false;
    if (source === "reading" && word.source.startsWith("Listening")) return false;
    if (filter === "due") return due.includes(word);
    if (filter === "mistake") return memory.fromMistake;
    if (filter === "mastered") return mastered.includes(word);
    return true;
  });
  const label = exam.toUpperCase();
  const rows = visible.map((word) => {
    const [text, color] = status(data.vocabulary[word.term]);
    return `<div class="vocab-row"><div class="word-cell">${button(tools.icon("volume", 16), "speak-word", word.term, "sound-btn", false, `Nghe phát âm ${word.term}`)}<div><strong>${word.term}</strong><small>${word.phonetic}</small></div></div>
      <div class="meaning-cell">${word.meaning}</div><div class="source-cell">${word.source}</div><span class="tag ${exam}">${label}</span><span class="tag ${color}">${text}</span></div>`;
  }).join("");
  return tools.shell(`<div class="vocab-page ${exam}-library">`
    + heading("Thư viện cá nhân", `Từ vựng ${label}`, `${all.length} từ mẫu · ${due.length} từ đến hạn`,
      button("Flashcard", "study", `flashcards:${exam}:library`, primary(exam)) + button("Kiểm tra nhanh", "study", `vocab-quiz:${exam}:library`))
    + `<section class="vocab-summary"><div class="card vocab-main-stat"><div class="vocab-ring" style="--mock-score:${all.length ? remembered.length / all.length * 100 : 0}%"></div><div class="vocab-goal-copy"><span class="tag ${exam}">Tiến độ ôn</span><h2>${remembered.length} / ${all.length} từ đã nhớ</h2></div></div>
      <div class="card compact-stat"><strong>${due.length}</strong><span>Đến hạn</span></div><div class="card compact-stat"><strong>${mastered.length}</strong><span>Thành thạo</span></div></section>
      <div class="card toolbar vocab-toolbar"><div class="tabs">${[["all","Tất cả"],["due","Đến hạn"],["mistake","Từ câu sai"],["mastered","Thành thạo"]].map(([value,text]) => button(text,"word-filter",value,`tab ${filter === value ? "active" : ""}`)).join("")}</div>
      <label class="select-wrap"><select aria-label="Nguồn từ" data-mock-change="word-source">${[["all","Mọi nguồn"],["reading","Reading"],["listening","Listening"]].map(([value,text]) => `<option value="${value}" ${source === value ? "selected" : ""}>${text}</option>`).join("")}</select></label></div>
      <div class="mock-table-scroll" tabindex="0" role="region" aria-label="Bảng từ vựng ${label}"><section class="card vocab-list-card"><div class="vocab-list-head"><span>Từ vựng</span><span>Nghĩa</span><span>Nguồn</span><span>Bộ từ</span><span>Trạng thái</span></div>${rows || '<p class="card-pad">Chưa có từ phù hợp.</p>'}</section></div></div>`);
}
