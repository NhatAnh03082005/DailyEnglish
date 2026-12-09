import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiVocabularyLibrary } from "@/features/vocabulary/ApiVocabulary";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Từ vựng IELTS" };

export default async function Page() {
  if (backendAuthEnabled) {
    const { displayName, initials, role } = await requireSession("/app/vocabulary/ielts");
    return <ApiVocabularyLibrary exam="ielts" viewer={{ displayName, initials, role }} />;
  }
  return <DemoPage screen="vocabulary-ielts" />;
}

