import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { createPublicMetadata } from "@/shared/seo/metadata";

export const metadata: Metadata = createPublicMetadata({
  title: "Luyện TOEIC, IELTS và học từ vựng",
  description: "DailyEnglish giúp bạn luyện đề, hiểu lỗi sai và học từ vựng trong ngữ cảnh TOEIC, IELTS.",
  path: "/",
});

export default function HomePage() {
  return <DemoPage screen="home" />;
}
