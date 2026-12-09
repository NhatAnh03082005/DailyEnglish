import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublishedVocabularySets } from "@/features/vocabulary/PublishedVocabularySets";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Bộ từ đã xuất bản" };

export default async function Page({ searchParams }: { searchParams: Promise<{ exam?: string }> }) {
  if (!backendAuthEnabled) notFound();
  const exam = (await searchParams).exam === "ielts" ? "ielts" : "toeic";
  const { displayName, initials, role } = await requireSession(`/app/vocabulary/sets?exam=${exam}`);
  return <PublishedVocabularySets key={exam} exam={exam} viewer={{ displayName, initials, role }} />;
}
