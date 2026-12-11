"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { logoutAction } from "@/features/auth/actions";
import { getProgressSummary } from "@/shared/api/generated/dailyEnglish";
import type { ProgressSummary } from "@/shared/api/generated/model";
import { routes } from "@/shared/lib/routes";
import { Icon } from "@/shared/ui/Icon";
import { useStudyRequest } from "./use-study-request";
import styles from "./StudyPage.module.css";

export type StudyViewer = { initials: string; displayName: string; role: "learner" | "admin" };
type AccountStats = Pick<ProgressSummary, "totalXp" | "streakDays">;

export function StudyAccount({ viewer, xp, stats }: { viewer: StudyViewer; xp?: number; stats?: AccountStats | null }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const progress = useStudyRequest<ProgressSummary>(getProgressSummary, 200, stats === undefined);
  const current = stats ?? progress.data;
  const streak = current?.streakDays.toLocaleString("vi-VN");
  const points = (xp ?? current?.totalXp)?.toLocaleString("vi-VN");

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);
  return <div className={`top-actions ${styles.topActions}`}>
    <span className={`top-stat streak ${styles.stat}`} aria-label={streak === undefined ? "Chuỗi ngày học" : `${streak} ngày học liên tiếp`}>
      <Icon name="flame" />{streak ?? "–"}<span className={styles.statUnit}>ngày</span>
    </span>
    <span className={`top-stat xp ${styles.stat}`} aria-label={points === undefined ? "Điểm kinh nghiệm" : `${points} XP`}>
      <Icon name="bolt" />{points ?? "–"}<span className={styles.statUnit}>XP</span>
    </span>
    <div className={`user-menu-wrap${open ? " open" : ""}`} ref={root}>
      <button className={`avatar ${styles.avatar}`} type="button" ref={trigger} aria-label="Mở menu tài khoản"
        aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(value => !value)}>{viewer.initials}</button>
      <div className={`user-popover ${styles.popover}`} id={menuId} hidden={!open}>
        <div className="user-popover-head"><span className="sm-avatar" aria-hidden="true">{viewer.initials}</span>
          <div><strong>{viewer.displayName}</strong><small>{viewer.role === "admin" ? "Quản trị viên" : "Học viên"}</small></div>
        </div>
        <nav className={styles.accountLinks} aria-label="Tài khoản">
          <Link href={routes.progress} onClick={close}><Icon name="user" />Hồ sơ &amp; lịch sử</Link>
          <Link href={routes.changePassword} onClick={close}><Icon name="lock" />Đổi mật khẩu</Link>
          <Link href={routes.pet} onClick={close}><Icon name="paw" />Lumi của tôi</Link>
          <Link href={routes.leaderboard} onClick={close}><Icon name="trophy" />Bảng xếp hạng</Link>
          {viewer.role === "admin" && <Link href={routes.adminEtl} onClick={close}><Icon name="progress" />Quản trị ETL</Link>}
        </nav>
        <div className="menu-divider" />
        <form className={styles.accountLinks} action={logoutAction}><button type="submit">Đăng xuất</button></form>
      </div>
    </div>
  </div>;
}
