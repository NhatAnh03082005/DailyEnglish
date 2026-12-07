import { quizOptions, type Word } from "../mock/vocabulary/data";
import { button, letters, type ViewTools } from "../view-helpers";

export function quizView(list: Word[], index: number, selected: number | undefined, correct: number, tools: ViewTools) {
  if (index >= list.length) return `<main class="study-page">${tools.studyTop(100, `${list.length} / ${list.length}`)}
    <section class="card quiz-card"><h1>Hoàn thành kiểm tra</h1><p>Đúng ${correct}/${list.length} câu. Trạng thái từ đã được cập nhật.</p><div class="page-actions">${button("Làm lại", "quiz-restart")}<a class="btn btn-primary" href="/app/progress">Xem tiến bộ</a></div></section></main>`;
  const word = list[index];
  const { choices, correctIndex } = quizOptions(word, index);
  const options = choices.map((choice, option) => {
    const color = selected === undefined ? "" : option === correctIndex ? "correct" : option === selected ? "wrong" : "";
    return button(`<span class="answer-key">${letters[option]}</span><span>${choice.meaning}</span>`, "quiz-answer", String(option), `quiz-option ${color}`, selected !== undefined);
  }).join("");
  return `<main class="study-page">${tools.studyTop(index / list.length * 100, `${index + 1} / ${list.length}`)}
    <section class="card quiz-card"><span class="quiz-kicker">Chọn nghĩa đúng</span><h1>${word.term}</h1><p class="quiz-context">${word.phonetic} · ${word.source}</p>
    <div class="quiz-options">${options}</div><div class="divider"></div><div class="page-actions">
    <span role="status">${selected === undefined ? "Chọn một đáp án" : selected === correctIndex ? "Chính xác" : `Đáp án: ${word.meaning}`}</span>
    ${selected === undefined ? "" : button("Câu tiếp theo","quiz-next","","btn btn-primary")}</div></section></main>`;
}
