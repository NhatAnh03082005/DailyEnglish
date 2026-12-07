import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiFlashcards } from "@/features/vocabulary/ApiVocabulary";
import { backendAuthEnabled } from "@/shared/auth/config";

export const metadata: Metadata = { title: "Flashcard" };

export default async function Page({ searchParams }: { searchParams: Promise<{ exam?: string; due?: string; session?: string; review?: string }> }) {
  const query = await searchParams;
  if (backendAuthEnabled && query.exam !== "ielts") {
    return <ApiFlashcards due={query.due === "1"} />;
  }
  return <DemoPage screen="flashcards" />;
}

