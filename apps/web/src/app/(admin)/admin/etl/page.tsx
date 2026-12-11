import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { EtlJobs } from "@/features/admin/EtlJobs";
import { StudyPage } from "@/features/vocabulary/StudyPage";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireAdmin } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Quản trị ETL" };

export default async function Page() {
  if (!backendAuthEnabled) return <DemoPage screen="admin" />;
  const { initials, displayName, role } = await requireAdmin();
  return <StudyPage viewer={{ initials, displayName, role }} active="admin"><EtlJobs /></StudyPage>;
}
