import { routes } from "@/shared/lib/routes";

export const footerTagline = "Luyện đúng trọng tâm. Tiến bộ mỗi ngày.";

export const footerGroups = [
  {
    title: "Luyện thi",
    links: [
      { label: "TOEIC", href: "/app/practice?exam=toeic", screen: "toeic" },
      { label: "IELTS", href: "/app/practice?exam=ielts", screen: "ielts" },
    ],
  },
  {
    title: "Học tập",
    links: [
      { label: "Từ vựng", href: routes.vocabulary, screen: "vocab" },
      { label: "Tiến bộ", href: routes.progress, screen: "profile" },
    ],
  },
] as const;
