"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { getProgressSummary, listProgressActivities } from "@/shared/api/generated/dailyEnglish";
import type { ProgressPage, ProgressSummary } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";
import { initialsFor } from "@/shared/lib/initials";
import { routes } from "@/shared/lib/routes";
import { StudyPage, StudyStatus } from "@/features/vocabulary/StudyPage";
import { useStudyRequest } from "@/features/vocabulary/use-study-request";
import { LumiPreview } from "@/features/lumi/LumiPreview";
import { LearningOverview } from "./LearningOverview";
import { GoalsEditor, ProfileEditor } from "./ProgressEditors";
import styles from "./progress-editors.module.css";

const summaryRequest = (options: RequestInit) => getProgressSummary(options);
const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
type Kind = "attempt" | "vocabulary" | undefined;
type Viewer = Parameters<typeof StudyPage>[0]["viewer"];

export function ApiProgress({ viewer }: { viewer: Viewer }) {
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState<Kind>();
  const [displayName, setDisplayName] = useState(viewer.displayName);
  const [editor, setEditor] = useState<"profile" | "goals">();
  const [notice, setNotice] = useState("");
  const activitiesRequest = useCallback((options: RequestInit) => listProgressActivities({ page, pageSize: 10, kind }, options), [kind, page]);
  const summary = useStudyRequest<ProgressSummary>(summaryRequest, 200);
  const activities = useStudyRequest<ProgressPage>(activitiesRequest, 200);
  const total = summary.data;

  const initials = initialsFor(displayName);
  const close = () => setEditor(undefined);

  return <StudyPage viewer={{ ...viewer, displayName, initials }} active="progress" stats={total ?? null}>
    <section className="card profile-card profile-card-compact">
      <div className="profile-avatar" aria-hidden="true">{initials}</div>
      <div className="profile-info"><div className="profile-name-row">
        <div><h1>{displayName}</h1><p>Tiến bộ học tập</p></div>
        <div className={styles.profileActions}>
          <button type="button" className="btn" onClick={() => { setNotice(""); setEditor("profile"); }}>Chỉnh sửa hồ sơ</button>
          <Link className="btn" href={routes.changePassword}>Đổi mật khẩu</Link>
          <Link className="btn" href={routes.leaderboard}>Bảng xếp hạng</Link>
        </div>
      </div></div>
    </section>
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {total ? <>
      <LearningOverview summary={total} editGoals={() => { setNotice(""); setEditor("goals"); }} />
      <section className="card profile-stat-strip" aria-label="Tổng quan tiến bộ">
        {[[total.completedAttempts, "Bài đã nộp", `${total.targetsMet} bài đạt mục tiêu · ${total.personalRecords} kỷ lục`],
          [total.savedWords, "Từ đã lưu"], [total.masteredWords, "Từ thành thạo"], [total.totalXp.toLocaleString("vi-VN"), "Tổng XP"]].map(([count, label, detail]) =>
          <article key={label} className="profile-stat-item"><div><strong>{count}</strong><span>{label}</span>{detail && <small>{detail}</small>}</div></article>)}
      </section>
      <LumiPreview lumi={total.lumi} />
    </> : <StudyStatus error={summary.error} retry={summary.retry} />}
    <section className="card profile-history-card">
      <div className="section-title"><h2>Lịch sử hoạt động</h2><div className="tabs">
        {([[undefined, "Tất cả"], ["attempt", "Bài thi"], ["vocabulary", "Từ vựng"]] as const).map(([value, label]) =>
          <button key={label} className={`tab ${kind === value ? "active" : ""}`} aria-pressed={kind === value} type="button"
            onClick={() => { setKind(value); setPage(1); }}>{label}</button>)}
      </div></div>
      {!activities.data ? <StudyStatus error={activities.error} retry={activities.retry} /> :
        <>
          {activities.data.items.map(item => <div key={`${item.kind}:${item.id}`} className="history-row profile-history-row">
            <div className="profile-history-activity"><Icon name={item.kind === "attempt" ? "file" : "book"} />
              <div><strong>{item.title}</strong><span>{date.format(new Date(item.occurredAt))}</span></div></div>
            <div className="profile-history-result"><b>{item.correct}/{item.total} câu đúng</b><span className="tag violet">+{item.xp} XP</span></div>
            <Link className="text-link" aria-label={`Chi tiết ${item.title}`} href={item.kind === "attempt"
              ? `/app/attempts/${item.id}/results?source=api`
              : `/app/vocabulary/quiz?exam=${item.exam}&session=${item.id}&review=1`}>Chi tiết</Link>
          </div>)}
          {!activities.data.items.length && <p>Chưa có hoạt động phù hợp.</p>}
          {(page > 1 || activities.data.hasMore) && <div className="page-actions">
            <button className="btn" type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}>Trang trước</button>
            <span>Trang {page}</span>
            <button className="btn" type="button" onClick={() => setPage(page + 1)} disabled={!activities.data.hasMore}>Trang sau</button>
          </div>}
        </>}
    </section>
    {editor === "profile" && <ProfileEditor name={displayName} onClose={close} onSaved={name => {
      setDisplayName(name); setNotice("Đã lưu hồ sơ."); close();
    }} />}
    {editor === "goals" && total && <GoalsEditor goals={total.goals} today={total.today} onClose={close} onSaved={() => {
      setNotice("Đã lưu mục tiêu."); summary.retry(); close();
    }} />}
  </StudyPage>;
}
