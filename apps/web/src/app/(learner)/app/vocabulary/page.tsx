import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiVocabularyHub } from "@/features/vocabulary/ApiVocabulary";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Học từ vựng" };

export default async function Page() {
  if (backendAuthEnabled) {
    const { displayName, initials, role } = await requireSession("/app/vocabulary");
    return <ApiVocabularyHub viewer={{ displayName, initials, role }} />;
  }
  return <DemoPage screen="vocab" />;
}

