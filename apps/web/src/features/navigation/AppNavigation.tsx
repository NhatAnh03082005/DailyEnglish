"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { routes } from "@/shared/lib/routes";

const items = [
  { href: routes.practicePart5, label: "Luyện đề", prefix: "/app/practice" },
  { href: routes.vocabulary, label: "Từ vựng", prefix: "/app/vocabulary" },
  { href: routes.progress, label: "Tiến bộ", prefix: "/app/progress" },
] as const;

export function AppNavigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className={mobile ? "mobile-nav" : "primary-nav"} aria-label="Khu học tập">
      {items.map((item) => (
        <Link className={`${mobile ? "mobile-link" : "primary-link"}${pathname.startsWith(item.prefix) ||
          (item.prefix === "/app/practice" && pathname.startsWith("/app/writing")) ? " active" : ""}`} href={item.href} key={item.prefix}>
          {mobile && <span className="mobile-nav-dot" aria-hidden="true" />}
          {item.label}
        </Link>
      ))}
      {mobile && <Link className={`mobile-link${pathname.startsWith("/app/pet") ? " active" : ""}`} href={routes.pet}><span className="mobile-nav-dot" />Lumi</Link>}
    </nav>
  );
}
