import type { ViewTools } from "../view-helpers";

export function studyEmpty(dueOnly: boolean, tools: ViewTools) {
  return `<main class="study-page">${tools.studyTop(0, "0 / 0")}<section class="card quiz-card"><h1>${dueOnly ? "Bạn đã ôn hết từ đến hạn" : "Bộ từ này chưa có từ để ôn"}</h1>
    <a class="btn btn-primary" data-route="vocab" data-study-exit href="/app/vocabulary">Quay về từ vựng</a></section></main>`;
}
