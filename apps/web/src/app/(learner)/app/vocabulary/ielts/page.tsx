import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";

export const metadata: Metadata = { title: "Từ vựng IELTS" };

export default function Page() {
  return <DemoPage screen="vocabulary-ielts" />;
}

