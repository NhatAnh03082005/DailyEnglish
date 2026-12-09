import type { Metadata } from "next";
import { AdminVocabularySets } from "@/features/admin/AdminVocabularySets";

export const metadata: Metadata = { title: "Quản trị bộ từ ETL" };

export default function Page() {
  return <AdminVocabularySets />;
}
