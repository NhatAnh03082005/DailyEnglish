import { toeicAnswerLabel } from "@/features/practice/toeic-answers";

import { attemptQuestions, type Attempt } from "../mock/practice/attempts";
import { button, escape, letters, primary, type ViewTools } from "../view-helpers";
import { listeningPanel } from "./ListeningScreen";
import { readingPassage } from "./ReadingScreen";

export function submitConfirmation(unanswered: number) {
  return `<p>${unanswered ? `Bạn còn ${unanswered} câu chưa trả lời.` : "Bạn đã trả lời toàn bộ câu hỏi."}</p><div class="modal-actions"><button class="btn" data-action="close-modal">Quay lại</button>${button("Xác nhận nộp bài", "confirm-submit", "", "btn btn-primary")}</div>`;
}

export function examView(attempt: Attempt, tools: ViewTools) {
  const list = attemptQuestions(attempt);
  const question = list[attempt.index] ?? list[0];
  const selected = attempt.answers[attempt.index];
  const nav = list.map((_, index) => button(String(index + 1), "question", String(index),
    `qnum ${attempt.answers[index] !== undefined ? "done" : ""} ${index === attempt.index ? "active" : ""} ${attempt.flags.includes(index) ? "flagged" : ""}`)).join("");
  const answerOptions = question.choices.map((label, index) => button(
    `<span class="answer-key">${attempt.exam === "toeic" ? toeicAnswerLabel(letters[index], label) : letters[index]}</span><span>${escape(label)}</span>`, "answer", String(index),
    `answer ${selected === index ? "selected" : ""}`,
  )).join("");
  const context = !question.context ? "" : attempt.skill === "listening"
    ? listeningPanel(question.context, tools)
    : readingPassage(question.context, attempt.exam);
  return `<div class="exam-shell ${attempt.exam === "ielts" ? "ielts-exam" : ""}">
    <header class="exam-top"><div class="exam-brand">${button("D", "leave", "", "brand-mark", false, "Rời bài và giữ bản nháp")}
      <div class="exam-title"><strong>${escape(attempt.title)}</strong><span>Đề mẫu · Target ${attempt.target}/${list.length} · ${attempt.mode === "simulation" ? "Mô phỏng" : "Luyện tập"}</span></div></div>
      <span class="save-state">${tools.icon("check", 15)} Bản nháp</span><div class="exam-time">${tools.icon("clock", 18)} <span data-mock-clock>—</span></div>
      ${button("Nộp bài", "submit", "", primary(attempt.exam))}
    </header>
    <div class="exam-layout"><aside class="question-nav"><h3>Danh sách câu hỏi</h3><p>${Object.keys(attempt.answers).length}/${list.length} câu đã trả lời</p><div class="question-grid">${nav}</div></aside>
      <main class="exam-content"><div class="exam-workspace mock-exam-workspace ${question.context && attempt.skill === "reading" ? "has-passage" : ""}">${context}
        <article class="card question-card"><div class="question-count">Câu ${attempt.index + 1} / ${list.length}</div>
          <div class="section-title"><h2>${escape(question.prompt)}</h2>${button(attempt.flags.includes(attempt.index) ? "Bỏ dấu" : "Đánh dấu", "flag")}</div>
          <div class="answers">${answerOptions}</div>
          <div class="question-actions">${button("Câu trước", "step", "-1", "btn", attempt.index === 0)}${button("Lưu từ liên quan", "save-question-word")}${button("Câu tiếp theo", "step", "1", primary(attempt.exam), attempt.index === list.length - 1)}</div>
        </article>
      </div></main></div></div>`;
}

export function missingAttempt(tools: ViewTools, submitted = false) {
  return tools.shell(`<section class="card card-pad"><h1>${submitted ? "Bạn chưa nộp bài này" : "Bài làm mẫu không có trên trình duyệt này"}</h1>
    ${submitted ? button("Tiếp tục làm bài", "resume-current", "", "btn btn-primary") : '<a class="btn btn-primary" href="/app/practice">Chọn đề luyện</a>'}</section>`);
}
