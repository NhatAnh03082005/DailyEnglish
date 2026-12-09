"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { StudyPage, StudyStatus } from "@/features/vocabulary/StudyPage";
import { useStudyRequest } from "@/features/vocabulary/use-study-request";
import { getLeaderboard } from "@/shared/api/generated/dailyEnglish";
import type { LeaderboardEntry, LeaderboardMetric, LeaderboardPage, LeaderboardPeriod } from "@/shared/api/generated/model";
import { initialsFor } from "@/shared/lib/initials";
import { allowedCategories, categories, metricKeys, metrics, periods, rankingHref, type RankingFilters } from "./ranking-filters";

type Viewer = Parameters<typeof StudyPage>[0]["viewer"];
const rules: Record<LeaderboardMetric, string> = {
  xp: "Tổng XP đã ghi nhận trong kỳ.",
  toeic: "Điểm quy đổi tốt nhất của bài đủ điều kiện theo phạm vi đã chọn.",
  ielts: "Band ước tính tốt nhất của bài đủ điều kiện theo kỹ năng và hình thức thi đã chọn.",
  targets: "Số bài đạt mục tiêu được ghi nhận thưởng XP.",
  mastered: "Số từ lần đầu đạt mức thành thạo trong tuần.",
  improvement: "Mức tăng giữa điểm tốt nhất của tuần đã chọn và tuần liền trước, trên cùng thang điểm. Cần có kết quả hợp lệ ở cả hai tuần.",
};

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeZone: "UTC" });
function rangeLabel({ startsOn, endsBefore }: LeaderboardPage["window"]) {
  if (!startsOn || !endsBefore) return "Tổng XP suốt đời";
  const lastDay = new Date(endsBefore);
  lastDay.setUTCDate(lastDay.getUTCDate() - 1);
  return `${date.format(new Date(startsOn))} – ${date.format(lastDay)} · Giờ Việt Nam`;
}

function scoreLabel(entry: LeaderboardEntry, filters: RankingFilters) {
  const ielts = filters.category?.startsWith("ielts-");
  const units = filters.metric === "xp" ? "XP" : filters.metric === "targets" ? "bài" :
    filters.metric === "mastered" ? "từ" : ielts ? "band" : "điểm";
  const score = entry.score.toLocaleString("vi-VN", ielts ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : {});
  return `${filters.metric === "improvement" ? "+" : ""}${score} ${units}`;
}

export function Leaderboard({ viewer, filters }: { viewer: Viewer; filters: RankingFilters }) {
  const router = useRouter();
  const { metric, period, category, page } = filters;
  const fetchBoard = useCallback((options: RequestInit) => getLeaderboard({ metric, period, category, page }, options),
    [metric, period, category, page]);
  const request = useStudyRequest<LeaderboardPage>(fetchBoard, 200);
  const data = request.data;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const categoryOptions = allowedCategories(metric);
  const pageHref = (index: number) => rankingHref({ ...filters, page: index });
  const select = (fields: Partial<RankingFilters>) => router.push(rankingHref({ ...filters, ...fields, page: 1 }), { scroll: false });
  const podium = data?.podium ?? [];

  return <StudyPage viewer={viewer} active="leaderboard" pageClass="leaderboard-page">
    <header className="page-head"><div><p className="eyebrow">Thi đua tích cực</p><h1>Bảng xếp hạng</h1>
      <p>Tuần mới bắt đầu lúc 00:00 thứ Hai theo giờ Việt Nam.</p>
    </div></header>
    <div className="card toolbar leaderboard-toolbar">
      <nav className="tabs leaderboard-tabs" aria-label="Loại bảng xếp hạng">
        {metricKeys.map(kind => <Link className={`tab${kind === metric ? " active" : ""}`} key={kind} aria-current={kind === metric ? "page" : undefined}
          href={rankingHref({ metric: kind, period: period === "all-time" && kind !== "xp" ? "current" : period,
            category: category && allowedCategories(kind).includes(category) ? category : undefined, page: 1 })} scroll={false}>{metrics[kind]}</Link>)}
      </nav>
      <div className="leaderboard-selects">
        {category && <select aria-label="Phạm vi điểm" value={category} onChange={event =>
          select({ category: categoryOptions.find(key => key === event.target.value) ?? category })}>
          {categoryOptions.map(key => <option value={key} key={key}>{categories[key]}</option>)}
        </select>}
        <select aria-label="Kỳ xếp hạng" value={period} onChange={event => select({ period: event.target.value as LeaderboardPeriod })}>
          <option value="current">{periods.current}</option><option value="last">{periods.last}</option>
          {metric === "xp" && <option value="all-time">{periods["all-time"]}</option>}
        </select>
      </div>
    </div>
    <p className="leaderboard-note">{rules[metric]}</p>
    {!data ? <StudyStatus error={request.error} retry={request.retry} /> : <>
      <section className="card leaderboard-viewer" aria-label="Thứ hạng của bạn">
        <div><h2>Thứ hạng của bạn</h2><p>{rangeLabel(data.window)}</p></div>
        {data.viewer ? <>
          <span className="leaderboard-own-score"><strong>#{data.viewer.rank}</strong> {scoreLabel(data.viewer, filters)}</span>
          {data.viewerPage && data.viewerPage !== page && <Link className="btn" href={pageHref(data.viewerPage)} scroll={false}>Đến trang của bạn</Link>}
        </> : <p>Bạn chưa có kết quả đủ điều kiện trong kỳ này.</p>}
      </section>
      {page === 1 && podium.length > 0 && <ol className="podium leaderboard-podium" aria-label="Dẫn đầu">
        {(podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium).map((entry, position) =>
          <li className="podium-person" key={position}><div className={`rank-avatar${entry.rank === 1 ? " first" : ""}`} aria-hidden="true">{initialsFor(entry.displayName)}</div>
            <strong>{entry.displayName}{entry.isYou && " (Bạn)"}</strong><span>{scoreLabel(entry, filters)}</span>
            <div className={`podium-step ${({ 1: "one", 2: "two", 3: "three" } as Record<number, string>)[entry.rank] ?? ""}`} aria-label={`Hạng ${entry.rank}`}>{entry.rank}</div>
          </li>)}
      </ol>}
      {data.items.length > 0 ? <div className="card leaderboard-results">
        <table aria-label={`Xếp hạng ${metrics[metric]}`}>
          <thead><tr><th scope="col">Hạng</th><th scope="col">Học viên</th><th scope="col">Kết quả</th></tr></thead>
          <tbody>{data.items.map((entry, index) => <tr key={index} className={entry.isYou ? "leaderboard-is-you" : undefined}>
            <td>#{entry.rank}</td><th scope="row">{entry.displayName}{entry.isYou && <span className="tag toeic">Bạn</span>}</th>
            <td>{scoreLabel(entry, filters)}</td>
          </tr>)}</tbody>
        </table>
      </div> : <div className="card card-pad">
        <p>{data.total === 0 ? "Chưa có dữ liệu xếp hạng trong kỳ này." : "Trang này chưa có kết quả."}</p>
        {data.total > 0 && <Link className="btn" href={pageHref(1)} scroll={false}>Về trang đầu</Link>}
      </div>}
      {pageCount > 1 && page <= pageCount && <nav className="page-actions leaderboard-pagination" aria-label="Phân trang xếp hạng">
        {page > 1 && <Link className="btn" href={pageHref(page - 1)} scroll={false}>Trang trước</Link>}
        <span>Trang {page} / {pageCount}</span>
        {page < pageCount && page < 10000 && <Link className="btn" href={pageHref(page + 1)} scroll={false}>Trang sau</Link>}
      </nav>}
    </>}
  </StudyPage>;
}
