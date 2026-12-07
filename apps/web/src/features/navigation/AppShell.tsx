import type { ReactNode } from "react";
import Link from "next/link";

import { logoutAction } from "@/features/auth/actions";
import { AppNavigation } from "@/features/navigation/AppNavigation";
import type { Session } from "@/shared/auth/session";
import { routes } from "@/shared/lib/routes";
import { Brand } from "@/shared/ui/Brand";
import { Icon } from "@/shared/ui/Icon";

type AppShellProps = {
  children: ReactNode;
  session: Session;
};

export function AppShell({ children, session }: AppShellProps) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Brand />
        <AppNavigation />
        <div className="top-actions">
          <span className="top-stat streak"><Icon name="flame" /><span>12 ngày</span></span>
          <span className="top-stat xp"><Icon name="bolt" /><span>2.480 XP</span></span>
          <button className="icon-btn" aria-label="Thông báo" type="button"><Icon name="bell" /><i className="notice-dot" /></button>
          <div className="user-menu-wrap">
            <span className="avatar" title={session.displayName}>{session.initials}</span>
            <div className="user-popover static-popover">
              <div className="user-popover-head"><span className="sm-avatar">{session.initials}</span><div><strong>{session.displayName}</strong><small>Học viên</small></div></div>
              <Link href={routes.progress}><Icon name="user" /> Hồ sơ &amp; lịch sử</Link>
              <Link href={routes.pet}><Icon name="spark" /> Lumi của tôi</Link>
              <Link href={routes.leaderboard}><Icon name="trophy" /> Bảng xếp hạng</Link>
              <div className="menu-divider" />
              <Link href={routes.adminEtl}><Icon name="progress" /> Quản trị ETL</Link>
              <form action={logoutAction}><button type="submit">Đăng xuất</button></form>
            </div>
          </div>
        </div>
      </header>
      <main className="page"><div className="page-inner">{children}</div></main>
      <footer className="site-footer"><Brand /><p>Luyện đúng trọng tâm. Tiến bộ mỗi ngày.</p><div><Link href={routes.practicePart5}>TOEIC</Link><Link href="/app/practice?exam=ielts">IELTS</Link><Link href={routes.vocabulary}>Từ vựng</Link><Link href={routes.adminEtl}>ETL</Link></div></footer>
      <AppNavigation mobile />
    </div>
  );
}
