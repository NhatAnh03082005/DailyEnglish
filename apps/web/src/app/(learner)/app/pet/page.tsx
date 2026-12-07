import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";

export const metadata: Metadata = { title: "Lumi của tôi" };

export default function Page() {
  return <DemoPage screen="pet" />;
}
