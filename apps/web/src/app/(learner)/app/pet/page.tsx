import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { LumiPage } from "@/features/lumi/LumiPage";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";
import { routes } from "@/shared/lib/routes";

export const metadata: Metadata = { title: "Lumi của tôi" };

export default async function Page() {
  if (backendAuthEnabled) {
    const { displayName, initials, role } = await requireSession(routes.pet);
    return <LumiPage viewer={{ displayName, initials, role }} />;
  }
  return <DemoPage screen="pet" />;
}
