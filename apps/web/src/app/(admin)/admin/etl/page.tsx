import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { EtlJobs } from "@/features/admin/EtlJobs";
import { backendAuthEnabled } from "@/shared/auth/config";

export const metadata: Metadata = { title: "Quản trị ETL" };

export default function Page() {
  return backendAuthEnabled ? <EtlJobs /> : <DemoPage screen="admin" />;
}
