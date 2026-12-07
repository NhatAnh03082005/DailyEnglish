import Link from "next/link";

import { Brand } from "@/shared/ui/Brand";
import { routes } from "@/shared/lib/routes";

export function PublicHeader() {
  return (
    <header className="topbar public-topbar">
      <Brand />
      <nav className="primary-nav" aria-label="Điều hướng chính">
        <Link className="primary-link" href={routes.practicePart5}>Luyện đề</Link>
        <Link className="primary-link" href={routes.vocabulary}>Từ vựng</Link>
        <Link className="primary-link" href={routes.progress}>Tiến bộ</Link>
      </nav>
      <div className="top-actions public-actions">
        <Link className="btn" href={routes.login}>Đăng nhập</Link>
        <Link className="btn btn-primary" href={routes.register}>Bắt đầu học</Link>
      </div>
    </header>
  );
}
