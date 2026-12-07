import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiProgress } from "@/features/progress/ApiProgress";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Tiến bộ" };

export default async function Page() {
  if (backendAuthEnabled) {
    const { displayName, initials, role } = await requireSession("/app/progress");
    return <ApiProgress viewer={{ displayName, initials, role }} />;
  }
  return <DemoPage screen="profile" />;
}
