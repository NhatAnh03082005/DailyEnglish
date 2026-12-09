import type { Metadata } from "next";

import { LoginScreen } from "@/features/auth/LoginScreen";
import { safeReturnTo } from "@/shared/lib/routes";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  const query = await searchParams;
  const notice = query.password === "updated" ? "Mật khẩu đã được cập nhật. Hãy đăng nhập bằng mật khẩu mới." : undefined;
  return <LoginScreen returnTo={safeReturnTo(query.returnTo)} error={typeof query.error === "string" ? query.error : undefined} notice={notice} />;
}
