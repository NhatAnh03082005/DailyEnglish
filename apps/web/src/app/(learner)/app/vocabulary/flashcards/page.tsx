import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiFlashcards } from "@/features/vocabulary/ApiFlashcards";
import { readStudyOptions, studyHref } from "@/features/vocabulary/study-options";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Flashcard" };

export default async function Page({ searchParams }: PageProps<"/app/vocabulary/flashcards">) {
  if (backendAuthEnabled) {
    const { exam, filters } = readStudyOptions(await searchParams);
    const path = studyHref("flashcards", exam, filters);
    await requireSession(path);
    return <ApiFlashcards key={path} exam={exam} filters={filters} />;
  }
  return <DemoPage screen="flashcards" />;
}

