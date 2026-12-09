import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ForgotPasswordForm } from "@/features/auth/PasswordForms";
import { backendAuthEnabled } from "@/shared/auth/config";
import { safeReturnTo } from "@/shared/lib/routes";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default async function Page({ searchParams }: { searchParams: Promise<{ returnTo?: string | string[] }> }) {
  if (!backendAuthEnabled) notFound();
  return <ForgotPasswordForm returnTo={safeReturnTo((await searchParams).returnTo)} />;
}
