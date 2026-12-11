import { formatToeicAnswer } from "@/features/practice/toeic-answers";

import { attemptQuestions, type Attempt } from "../mock/practice/attempts";
import type { MockData } from "../mock/store";
import { button, escape, heading, letters, primary, type ViewTools } from "../view-helpers";

export function mistakesView(attempt: Attempt, tools: ViewTools, sort: string, filter: string, data: MockData) {
  let list = attemptQuestions(attempt).map((question, index) => ({ question, index }))
    .filter(({ question, index }) => attempt.answers[index] !== question.correct);
  const count = list.length;
  if (filter === "saved") list = list.filter(({ question }) => data.vocabulary[question.word]);
  if (filter === "blank") list = list.filter(({ index }) => attempt.answers[index] === undefined);
  if (sort === "reverse") list.reverse();
  const rows = list.map(({ question, index }) => {
    const choice = (position: number) => attempt.exam === "toeic"
      ? formatToeicAnswer(letters[position], question.choices[position]) : question.choices[position];
    const selected = attempt.answers[index];
    const selectedText = question.choices[selected] === undefined ? "Chưa trả lời" : choice(selected);
    return `<article class="card mistake-card">
    <div class="mistake-head"><span class="tag ${attempt.exam}">Câu ${index + 1}</span>${button("Lưu từ vựng", "mistake-word", String(index), "text-link")}</div>
    <h3>${escape(question.prompt)}</h3><div class="answer-review">
    <div class="review-option wrong"><span>${escape(selectedText)}</span><b>Bạn chọn</b></div>
    <div class="review-option correct"><span>${escape(choice(question.correct))}</span><b>Đáp án đúng</b></div></div>
    <div class="explanation"><strong>Giải thích:</strong> ${escape(question.explanation)}</div></article>`;
  }).join("");
  return tools.shell(heading("Ôn tập sau bài thi", "Câu sai cần xem lại", `${count} câu · ${escape(attempt.title)}`,
    button("Lưu tất cả từ", "save-all", "", "btn", count === 0) + (count ? button(`Làm lại ${count} câu`, "retry-mistakes", "", primary(attempt.exam)) : ""))
    + `<div class="card toolbar"><div class="tabs">${[["all","Tất cả"],["blank","Chưa trả lời"],["saved","Có từ đã lưu"]].map(([value,label]) => button(label,"mistake-filter",value,`tab ${filter === value ? "active" : ""}`)).join("")}</div>
      <label class="select-wrap"><select aria-label="Sắp xếp câu sai" data-mock-change="mistake-sort"><option value="original">Theo thứ tự câu</option><option value="reverse" ${sort === "reverse" ? "selected" : ""}>Thứ tự giảm dần</option></select></label></div>
      <section class="grid">${rows || '<div class="card card-pad">Không có câu nào trong bộ lọc này.</div>'}</section>`);
}
