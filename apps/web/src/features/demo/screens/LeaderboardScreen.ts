import { attemptScore } from "../mock/practice/attempts";
import { competitors } from "../mock/profile/data";
import type { MockData } from "../mock/store";
import { button, escape, heading, weekStart, type ViewTools } from "../view-helpers";

const rankingLabels = { xp:"XP", toeic:"TOEIC", ielts:"IELTS", targets:"Target đạt", remembered:"Từ thành thạo", improvement:"Mức cải thiện" };
export type Ranking = keyof typeof rankingLabels;

export function leaderboardView(data: MockData, name: string, metric: Ranking, period: string, tools: ViewTools) {
  const last = period === "last";
  const start = weekStart(last ? -1 : 0);
  const end = weekStart(last ? 0 : 1);
  const inPeriod = (date: number) => date >= start && date < end;
  const latest = Object.values(data.attempts).filter((attempt) => attempt.submittedAt && inPeriod(attempt.submittedAt));
  const user = { name, xp: data.activities.filter((entry) => inPeriod(entry.at)).reduce((total, entry) => total + entry.xp, 0), toeic:785, ielts:6.5,
    targets:latest.filter((attempt)=>attemptScore(attempt).correct>=attempt.target).length,
    remembered:Object.values(data.vocabulary).filter((memory)=>memory.correct>=3).length, improvement:0, me:true };
  const differences = { xp: 120, toeic: 5, ielts: 0.5, targets: 1, remembered: 3, improvement: 2 };
  const scores = [...competitors.map((person, index) => ({ ...person, me: false,
    score: person[metric] - (last ? (index % 2 + 1) * differences[metric] : 0) })), { ...user, score: user[metric] }]
    .sort((a,b)=>b.score-a.score);
  return tools.shell(heading("Thi đua tích cực", "Bảng xếp hạng", "So sánh với các học viên mẫu")
    + `<div class="card toolbar"><div class="tabs">${Object.entries(rankingLabels).map(([key,label])=>button(label,"rank-filter",key,`tab ${metric===key?"active":""}`)).join("")}</div>
    <select aria-label="Kỳ xếp hạng" data-mock-change="rank-period"><option value="current">Tuần này</option><option value="last" ${period==="last"?"selected":""}>Tuần trước</option></select></div>
    <div class="podium">${([1,0,2] as const).map((index) => `<div class="podium-person"><strong>${escape(scores[index].name)}</strong><span>${scores[index].score.toLocaleString("vi-VN")} ${rankingLabels[metric]}</span><div class="podium-step ${["one","two","three"][index]}">${index + 1}</div></div>`).join("")}</div>
    <section class="card rank-table mock-rank-table">${scores.map((person,index)=>`<div class="rank-row ${person.me?"me":""}"><b>#${index+1}</b><div class="rank-person"><span class="sm-avatar">${escape(Array.from(person.name)[0])}</span><strong>${escape(person.name)}</strong></div><span>${person.score.toLocaleString("vi-VN")} ${rankingLabels[metric]}</span></div>`).join("")}</section>`);
}
