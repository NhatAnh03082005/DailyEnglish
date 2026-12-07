import type { Metadata } from "next";

import { LoginScreen } from "@/features/auth/LoginScreen";
import type { DemoQuery } from "@/features/demo/demo-routes";
import { safeReturnTo } from "@/shared/lib/routes";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function Page({ searchParams }: { searchParams: Promise<DemoQuery> }) {
  const query = await searchParams;
  return <LoginScreen returnTo={safeReturnTo(query.returnTo)} error={typeof query.error === "string" ? query.error : undefined} />;
}
