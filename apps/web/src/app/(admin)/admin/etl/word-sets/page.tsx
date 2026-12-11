import type { Metadata } from "next";
import { AdminVocabularySets } from "@/features/admin/AdminVocabularySets";
import { StudyPage } from "@/features/vocabulary/StudyPage";
import { requireAdmin } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Quản trị bộ từ ETL" };

export default async function Page() {
  const { initials, displayName, role } = await requireAdmin();
  return <StudyPage viewer={{ initials, displayName, role }} active="admin"><AdminVocabularySets /></StudyPage>;
}
