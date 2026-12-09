import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublishedVocabularySet } from "@/features/vocabulary/PublishedVocabularySets";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Chi tiết bộ từ" };

export default async function Page({ params }: { params: Promise<{ setId: string }> }) {
  const { setId } = await params;
  if (!backendAuthEnabled || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(setId)) notFound();
  const { displayName, initials, role } = await requireSession(`/app/vocabulary/sets/${setId}`);
  return <PublishedVocabularySet id={setId} viewer={{ displayName, initials, role }} />;
}
