import type { Metadata } from "next";
import type { ReactNode } from "react";

import { requireSession } from "@/shared/auth/session";
import { privateMetadata } from "@/shared/seo/metadata";

export const metadata: Metadata = privateMetadata;

export default async function LearnerLayout({ children }: { children: ReactNode }) {
  await requireSession("/app");
  return children;
}
