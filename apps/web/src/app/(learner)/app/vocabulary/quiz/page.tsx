import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiQuiz } from "@/features/vocabulary/ApiVocabulary";
import { backendAuthEnabled } from "@/shared/auth/config";

export const metadata: Metadata = { title: "Kiểm tra từ vựng" };

export default async function Page({ searchParams }: { searchParams: Promise<{ exam?: string; due?: string; session?: string; review?: string }> }) {
  const query = await searchParams;
  if (backendAuthEnabled && query.exam !== "ielts") {
    const session = typeof query.session === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.session) ? query.session : undefined;
    return <ApiQuiz sessionId={session} due={query.due === "1"} review={query.review === "1"} />;
  }
  return <DemoPage screen="vocab-quiz" />;
}

