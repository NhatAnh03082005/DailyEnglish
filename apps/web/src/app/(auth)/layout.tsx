import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";

import styles from "@/features/auth/Auth.module.css";
import { routes } from "@/shared/lib/routes";
import { privateMetadata } from "@/shared/seo/metadata";

export const metadata: Metadata = privateMetadata;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.home} href={routes.home}>
          <span aria-hidden="true">←</span>
          Về trang chủ
        </Link>
      </header>
      <div className={styles.content}>
        <section className={styles.welcome} aria-label="Giới thiệu DailyEnglish">
          <p className={styles.eyebrow}>Chào mừng đến với</p>
          <p className={styles.wordmark}>Daily<span>English</span></p>
          <p className={styles.description}>
            Luyện đề TOEIC và IELTS, học từ vựng trong ngữ cảnh và theo dõi tiến bộ của bạn qua từng bài luyện.
          </p>
        </section>
        {children}
      </div>
    </main>
  );
}
