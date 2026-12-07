import type { MockData } from "../mock/store";
import { button, dateLabel, escape, weekStart, type ViewTools } from "../view-helpers";

export function profileForm(name: string) {
  return `<form data-mock-form="profile"><label class="field">Tên hiển thị<input name="name" required maxlength="60" value="${escape(name)}"></label><div class="modal-actions"><button class="btn btn-primary" type="submit">Lưu hồ sơ</button></div></form>`;
}

export function goalsForm(profile: MockData["profile"]) {
  return `<form data-mock-form="goals"><label class="field">TOEIC<input name="toeic" type="number" min="10" max="990" step="5" value="${profile.toeic}" required></label>
          <label class="field">IELTS<input name="ielts" type="number" min="0" max="9" step=".5" value="${profile.ielts}" required></label>
          <div class="modal-actions"><button class="btn btn-primary" type="submit">Lưu mục tiêu</button></div></form>`;
}

export function activityDetail(entry: MockData["activities"][number], href: string, isAttempt: boolean) {
  return `<p>${dateLabel(entry.at)} · Kết quả ${escape(entry.score)} · +${entry.xp} XP</p><div class="modal-actions"><a class="btn btn-primary" href="${escape(href)}">${isAttempt ? "Xem kết quả bài làm" : "Mở từ vựng"}</a></div>`;
}

export function profileView(data: MockData, name: string, filter: string, tools: ViewTools) {
  const recent = data.activities.filter((entry) => entry.at >= weekStart());
  const weeklyXp = recent.reduce((total, entry) => total + entry.xp, 0);
  const history = data.activities.map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => filter === "all" || (filter === "words") === entry.title.startsWith("Kiểm tra từ"));
  return tools.shell(`<section class="card profile-card profile-card-compact"><div class="profile-avatar">${escape(Array.from(name)[0]?.toUpperCase() ?? "A")}</div>
    <div class="profile-info"><div class="profile-name-row"><div><h1>${escape(name)}</h1><p>Hồ sơ học thử</p></div>${button("Chỉnh sửa hồ sơ","edit-profile","","btn profile-edit-btn")}</div></div></section>
    <section class="profile-goal-layout"><div class="card profile-goals-card"><div class="section-title"><h2>Mục tiêu học tập</h2>${button("Điều chỉnh","edit-goals","","text-link")}</div>
      <div class="profile-goal-pair">${([["TOEIC", 785, data.profile.toeic, "điểm"], ["IELTS", 6.5, data.profile.ielts, "band"]] as const).map(([exam,score,target,unit]) =>
        `<article class="profile-goal-item ${exam.toLowerCase()}-goal"><span class="goal-label">${exam}</span><strong>${score} <small>/ ${target} ${unit}</small></strong><p>Điểm minh họa · Mục tiêu của bạn</p><div class="h-progress"><i style="width:${target ? Math.min(100, score / target * 100) : 100}%"></i></div></article>`).join("")}</div></div>
      <div class="card profile-week-card"><span class="profile-section-kicker">Tuần này</span><strong class="profile-week-value">+${weeklyXp.toLocaleString("vi-VN")} XP</strong><p>${recent.length} hoạt động đã ghi nhận</p></div></section>
    <section class="card profile-stat-strip">${[[Object.values(data.attempts).filter((attempt)=>attempt.submittedAt).length,"Bài đã nộp"],[Object.keys(data.vocabulary).length,"Từ đã lưu"],[Object.values(data.vocabulary).filter((memory)=>memory.correct >= 3).length,"Từ thành thạo"],[data.xp.toLocaleString("vi-VN"),"Tổng XP"]].map(([value,text])=>`<article class="profile-stat-item"><div><strong>${value}</strong><span>${text}</span></div></article>`).join("")}</section>
    <section class="card profile-history-card"><div class="section-title"><h2>Lịch sử hoạt động</h2><div class="tabs">${[["all","Tất cả"],["exam","Bài thi"],["words","Từ vựng"]].map(([value,label])=>button(label,"history-filter",value,`tab ${filter===value?"active":""}`)).join("")}</div></div>
    ${history.map(({ entry,index })=>`<div class="history-row profile-history-row"><div class="profile-history-activity"><div><strong>${escape(entry.title)}</strong><span>${dateLabel(entry.at)}</span></div></div><div class="profile-history-result"><b>${entry.score}</b><span class="tag violet">+${entry.xp} XP</span></div>${button("Chi tiết","history-detail",String(index),"text-link")}</div>`).join("") || "<p>Chưa có hoạt động phù hợp.</p>"}</section>`, "profile-progress-page");
}
