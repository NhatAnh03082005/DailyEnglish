import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";

export const metadata: Metadata = { title: "Quản trị ETL" };

export default function Page() {
  return <DemoPage screen="admin" />;
}
