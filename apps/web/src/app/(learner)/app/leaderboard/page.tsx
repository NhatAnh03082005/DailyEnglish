import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";

export const metadata: Metadata = { title: "Bảng xếp hạng" };

export default function Page() {
  return <DemoPage screen="leaderboard" />;
}
