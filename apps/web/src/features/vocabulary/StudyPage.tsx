import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/shared/ui/Brand";
import { Icon } from "@/shared/ui/Icon";
import { routes } from "@/shared/lib/routes";
import { StudyAccount, type StudyViewer } from "./StudyAccount";
import styles from "./StudyPage.module.css";

export function StudyPage({ viewer, active, children, xp, stats, pageClass = "" }: {
  viewer: StudyViewer; active: "practice" | "vocabulary" | "progress" | "pet" | "leaderboard" | "admin"; children: ReactNode;
  xp?: number; stats?: { totalXp: number; streakDays: number } | null; pageClass?: string;
}) {
  const progressActive = active === "progress" || active === "pet" || active === "leaderboard";
  return <div className={`app-shell ${styles.shell}`}>
    <header className="topbar">
      <Brand />
      <nav className="primary-nav" aria-label="Điều hướng chính">
        <Link className={`primary-link ${active === "practice" ? "active" : ""}`} href={routes.practicePart5}>Luyện đề</Link>
        <Link className={`primary-link ${active === "vocabulary" ? "active" : ""}`} href={routes.vocabulary}>Từ vựng</Link>
        <Link className={`primary-link ${progressActive ? "active" : ""}`} href={routes.progress}>Tiến bộ</Link>
      </nav>
      <StudyAccount viewer={viewer} xp={xp} stats={stats} />
    </header>
    <main className={`page ${active === "progress" ? "profile-progress-page" : ""} ${pageClass}`}><div className="page-inner">{children}</div></main>
    <footer className={`site-footer ${styles.footer}`}>
      <Brand /><p>Luyện đúng trọng tâm. Tiến bộ mỗi ngày.</p>
      <div><Link href={routes.practicePart5}>TOEIC</Link><Link href="/app/practice?exam=ielts">IELTS</Link>
        <Link href={routes.vocabulary}>Từ vựng</Link>{viewer.role === "admin" && <Link href={routes.adminEtl}>ETL</Link>}
      </div>
    </footer>
    <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">
      <Link className="mobile-link" href="/"><Icon name="home" /><span>Trang chủ</span></Link>
      <Link className={`mobile-link ${active === "practice" ? "active" : ""}`} href={routes.practicePart5}><Icon name="file" /><span>Luyện đề</span></Link>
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
