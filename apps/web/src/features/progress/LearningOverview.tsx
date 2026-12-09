import type { ExamType, ProgressBestScores, ProgressSummary } from "@/shared/api/generated/model";

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeZone: "UTC" });
const goalsExams = ["toeic", "ielts"] as const;

function scoreLabel(exam: ExamType, value: number) {
  return exam === "ielts" ? value.toFixed(1) : value.toLocaleString("vi-VN");
}

function bestFor(exam: ExamType, scores: ProgressBestScores) {
  if (exam === "toeic") return scores.toeicTotal;
  if (scores.ieltsReading === null && scores.ieltsListening === null) return null;
  return Math.max(scores.ieltsReading ?? 0, scores.ieltsListening ?? 0);
}

export function LearningOverview({ summary, editGoals }: { summary: ProgressSummary; editGoals: () => void }) {
  return <section className="profile-goal-layout" aria-label="Mục tiêu và hoạt động tuần này">
    <div className="card profile-goals-card">
      <div className="section-title"><h2>Mục tiêu học tập</h2><button className="text-link" type="button" onClick={editGoals}>Điều chỉnh</button></div>
      <div className="profile-goal-pair">
        {goalsExams.map(exam => {
          const goal = summary.goals.find(candidate => candidate.exam === exam);
          const overallBest = bestFor(exam, summary.bestScores);
          const score = goal ? goal.best : overallBest;
          const unit = exam === "toeic" ? "điểm" : "band";
          const progress = goal && score !== null ? Math.min(100, score / goal.target * 100) : 0;

          return <article className={`profile-goal-item ${exam}-goal`} key={exam} aria-label={`Mục tiêu ${exam.toUpperCase()}`}>
            <span className="goal-label">{exam.toUpperCase()}</span>
            <strong>{score === null ? "—" : scoreLabel(exam, score)} <small>{goal ? `/ ${scoreLabel(exam, goal.target)} ${unit}` : unit}</small></strong>
            <p>{exam === "toeic" ? "Điểm toàn bài tốt nhất" : "Band cao nhất của Reading hoặc Listening"}
              {goal && goal.deadline < summary.today && " tính đến hạn"}</p>
            {goal ? <>
              <p>Hạn <time dateTime={goal.deadline}>{date.format(new Date(`${goal.deadline}T00:00:00Z`))}</time>
                {goal.status === "achieved" ? " · Đã đạt" : goal.status === "expired" ? " · Đã hết hạn" : " · Đang theo dõi"}</p>
              <div className="h-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
            </> : <p>Chưa đặt mục tiêu</p>}
            {goal && score !== overallBest && overallBest !== null && <p>Kỷ lục hiện tại {scoreLabel(exam, overallBest)} {unit}</p>}
          </article>;
        })}
      </div>
    </div>
    <div className="card profile-week-card">
      <span className="profile-section-kicker">Tuần này</span>
      <strong className="profile-week-value">+{summary.weeklyXp.toLocaleString("vi-VN")} XP</strong>
      <p>{summary.weeklyActivities} hoạt động đã ghi nhận</p>
      <small>{summary.streakDays} ngày học liên tiếp</small>
    </div>
  </section>;
}
