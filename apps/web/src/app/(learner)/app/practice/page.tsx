import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { examFromQuery, type DemoQuery } from "@/features/demo/demo-routes";

export const metadata: Metadata = { title: "Chọn bài luyện" };

export default async function PracticePage({ searchParams }: { searchParams: Promise<DemoQuery> }) {
  const query = await searchParams;
  const exam = examFromQuery(query);
  const part = exam === "toeic" && typeof query.part === "string" && /^[1-7]$/.test(query.part) ? query.part : undefined;
  return <DemoPage screen="practice" exam={exam} part={part} />;
}
