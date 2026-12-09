import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiVocabularyQuiz } from "@/features/vocabulary/ApiVocabularyQuiz";
import { readStudyOptions, studyHref } from "@/features/vocabulary/study-options";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Kiểm tra từ vựng" };

export default async function Page({ searchParams }: PageProps<"/app/vocabulary/quiz">) {
  if (backendAuthEnabled) {
    const query = await searchParams;
    const { exam = "toeic", filters, mode } = readStudyOptions(query);
    const session = typeof query.session === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.session) ? query.session : undefined;
    const review = query.review === "1";
    const path = studyHref("quiz", exam, filters, mode) + (session ? `&session=${session}` : "") + (review ? "&review=1" : "");
    await requireSession(path);
    return <ApiVocabularyQuiz key={path} exam={exam} filters={filters} mode={mode} sessionId={session} review={review} />;
  }
  return <DemoPage screen="vocab-quiz" />;
}

