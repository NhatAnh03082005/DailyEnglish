import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { siteConfig } from "@/shared/config/site";

import "@/features/demo/styles.css";
import "@/features/vocabulary/vocabulary-study.css";
import "@/features/writing/writing.css";

export const metadata: Metadata = {
  metadataBase: siteConfig.siteUrl ? new URL(siteConfig.siteUrl) : undefined,
  title: {
    default: "DailyEnglish",
    template: "%s · DailyEnglish",
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  robots: siteConfig.isIndexable
    ? undefined
    : { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f9fc",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html data-scroll-behavior="smooth" lang="vi">
      <body>{children}</body>
    </html>
  );
}
