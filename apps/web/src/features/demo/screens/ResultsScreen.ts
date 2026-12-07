import { attemptScore, type Attempt } from "../mock/practice/attempts";
import { button, dateLabel, heading, primary, progress, type ViewTools } from "../view-helpers";

export function resultView(attempt: Attempt, tools: ViewTools) {
  const { correct, total, xp } = attemptScore(attempt);
  const percent = Math.round(correct * 100 / total);
  const passed = correct >= attempt.target;
  return tools.shell(
    heading("Kết quả bài làm", attempt.title, `${dateLabel(attempt.submittedAt ?? Date.now())} · Chấm theo số câu đúng trong đề mẫu`,
      button("Xem câu sai", "mistakes") + button("Làm lại", "retry", "", primary(attempt.exam)))
    + `<div class="results-page ${attempt.exam === "ielts" ? "ielts-theme" : "toeic-theme"}">
      <section class="card result-hero"><div class="score-ring mock-score-ring" style="--mock-score:${percent}%">
        <div class="score-value"><strong>${correct}/${total}</strong><span>Câu đúng</span></div></div>
        <div class="result-copy"><span class="tag ${passed ? "green" : "gold"}">${passed ? "Đạt target" : "Chưa đạt target"}</span>
          <h2>${passed ? "Bạn đã đạt mục tiêu!" : "Hãy thử lại sau khi ôn câu sai"}</h2>
          <p>Mục tiêu ${attempt.target}/${total} câu · Bạn đã trả lời ${Object.keys(attempt.answers).length}/${total} câu.</p></div>
        <div class="reward-stack"><h3>Phần thưởng</h3><div class="reward-line"><span>XP nhận được</span><b>+${xp} XP</b></div></div>
      </section>
      <section class="card breakdown-card"><h2>Phân tích điểm</h2>
        <div class="breakdown-row"><strong>Tỷ lệ đúng</strong>${progress(percent)}<b>${percent}%</b></div>
        <a class="btn" href="/app/progress">Xem tiến bộ</a></section></div>`,
  );
}
