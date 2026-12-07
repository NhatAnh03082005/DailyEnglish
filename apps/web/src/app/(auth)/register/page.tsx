import type { Metadata } from "next";

import { RegisterScreen } from "@/features/auth/RegisterScreen";
import type { DemoQuery } from "@/features/demo/demo-routes";
import { safeReturnTo } from "@/shared/lib/routes";

export const metadata: Metadata = { title: "Đăng ký" };

export default async function Page({ searchParams }: { searchParams: Promise<DemoQuery> }) {
  const query = await searchParams;
  return <RegisterScreen returnTo={safeReturnTo(query.returnTo)} error={typeof query.error === "string" ? query.error : undefined} />;
}
