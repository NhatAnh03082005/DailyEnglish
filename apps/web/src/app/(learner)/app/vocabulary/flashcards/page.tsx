import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiFlashcards } from "@/features/vocabulary/ApiFlashcards";
import { StudyPage } from "@/features/vocabulary/StudyPage";
import { readStudyOptions, studyHref } from "@/features/vocabulary/study-options";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Flashcard" };

export default async function Page({ searchParams }: PageProps<"/app/vocabulary/flashcards">) {
  if (backendAuthEnabled) {
    const { exam, filters } = readStudyOptions(await searchParams);
    const path = studyHref("flashcards", exam, filters);
    const { initials, displayName, role } = await requireSession(path);
    return <StudyPage viewer={{ initials, displayName, role }} active="vocabulary">
      <ApiFlashcards key={path} exam={exam} filters={filters} />
    </StudyPage>;
  }
  return <DemoPage screen="flashcards" />;
}

