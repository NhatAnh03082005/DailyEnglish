import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/features/auth/actions";
import { Icon } from "@/shared/ui/Icon";
import { routes } from "@/shared/lib/routes";

type Viewer = { initials: string; displayName: string; role: "learner" | "admin" };

export function StudyPage({ viewer, active, children, xp, pageClass = "" }: {
  viewer: Viewer; active: "vocabulary" | "progress" | "pet" | "leaderboard"; children: ReactNode; xp?: number; pageClass?: string;
}) {
  return <div className="app-shell">
    <header className="topbar">
      <Link href="/" className="brand btn-ghost" aria-label="Về trang chủ"><span className="brand-mark">D</span><span>Daily<span className="brand-sub">English</span></span></Link>
      <nav className="primary-nav" aria-label="Điều hướng chính">
        <Link className="primary-link" href="/app/practice?exam=toeic&part=5">Luyện đề</Link>
        <Link className={`primary-link ${active === "vocabulary" ? "active" : ""}`} href="/app/vocabulary">Từ vựng</Link>
        <Link className={`primary-link ${active !== "vocabulary" ? "active" : ""}`} href="/app/progress">Tiến bộ</Link>
      </nav>
      <div className="top-actions">
        {xp !== undefined && <span className="top-stat xp"><Icon name="bolt" />{xp.toLocaleString("vi-VN")} XP</span>}
        <details className="user-menu-wrap study-account">
          <summary className="avatar" aria-label="Mở menu tài khoản">{viewer.initials}</summary>
          <div className="user-popover"><div className="user-popover-head"><strong>{viewer.displayName}</strong></div>
            <Link className="btn" href="/app/progress">Hồ sơ &amp; lịch sử</Link>
            <Link className="btn" href={routes.changePassword}>Đổi mật khẩu</Link>
            <Link className="btn" href="/app/pet">Lumi của tôi</Link>
            <Link className="btn" href={routes.leaderboard}>Bảng xếp hạng</Link>
            {viewer.role === "admin" && <Link className="btn" href="/admin/etl">Quản trị ETL</Link>}
            <form action={logoutAction}><button className="btn" type="submit">Đăng xuất</button></form>
          </div>
        </details>
      </div>
    </header>
    <main className={`page ${active === "progress" ? "profile-progress-page" : ""} ${pageClass}`}><div className="page-inner">{children}</div></main>
    <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">
      <Link className="mobile-link" href="/"><Icon name="home" /><span>Trang chủ</span></Link>
      <Link className="mobile-link" href="/app/practice?exam=toeic&part=5"><Icon name="file" /><span>Luyện đề</span></Link>
      <Link className={`mobile-link ${active === "vocabulary" ? "active" : ""}`} href="/app/vocabulary"><Icon name="book" /><span>Học từ</span></Link>
      {active === "pet" && <Link className="mobile-link active" href={routes.pet}><Icon name="paw" /><span>Lumi</span></Link>}
      {active === "leaderboard" && <Link className="mobile-link active" href={routes.leaderboard}><Icon name="trophy" /><span>Xếp hạng</span></Link>}
      <Link className={`mobile-link ${active === "progress" ? "active" : ""}`} href="/app/progress"><Icon name="user" /><span>Tiến bộ</span></Link>
    </nav>
  </div>;
}

export function StudyStatus({ error, retry }: { error?: string; retry: () => void }) {
  return <div className="card card-pad">
    <p role={error ? "alert" : "status"}>{error ?? "Đang tải dữ liệu…"}</p>
    {error && <button type="button" className="btn" onClick={retry}>Thử lại</button>}
  </div>;
}
