import type { Word } from "../mock/vocabulary/data";
import { button, primary, type ViewTools } from "../view-helpers";

export function flashView(word: Word, index: number, total: number, flipped: boolean, bank: string, dueOnly: boolean, tools: ViewTools) {
  return `<main class="study-page">${tools.studyTop(index / total * 100, `${index + 1} / ${total}`)}<div class="flash-stage">
      <div class="flash-meta">${dueOnly ? "Ôn từ đến hạn" : "Ôn bộ từ mẫu"} · ${word.exam.toUpperCase()}</div>
      <article class="flashcard ${flipped ? "flipped" : ""}" data-mock="flip"><div class="flashcard-inner">
        <div class="flash-face flash-front"><span class="word-type">${word.source}</span><h1>${word.term}</h1><div class="phonetic">${word.phonetic}</div>${button(tools.icon("volume"), "speak-word", word.term, "flash-audio", false, `Nghe phát âm ${word.term}`)}<span class="flip-hint">Chạm hoặc nhấn Space để lật</span></div>
        <div class="flash-face flash-back"><span class="tag ${word.exam}">${word.exam.toUpperCase()}</span><h2>${word.meaning}</h2><span class="flip-hint">Chạm để lật lại</span></div></div></article>
      <div class="page-actions mock-study-actions">${button("Từ trước","card-step","-1","btn",total < 2)}${button("Lật thẻ","flip")}${button("Từ tiếp theo","card-step","1",primary(word.exam),total < 2)}${button("Kiểm tra bộ từ","study",`vocab-quiz:${bank}`)}</div>
    </div></main>`;
}
