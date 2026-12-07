import type { Metadata } from "next";
import type { ReactNode } from "react";

import { requireAdmin } from "@/shared/auth/session";
import { privateMetadata } from "@/shared/seo/metadata";

export const metadata: Metadata = privateMetadata;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}
