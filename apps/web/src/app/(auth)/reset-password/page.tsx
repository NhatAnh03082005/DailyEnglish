import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResetPasswordForm } from "@/features/auth/PasswordForms";
import { backendAuthEnabled } from "@/shared/auth/config";

export const metadata: Metadata = { title: "Đặt lại mật khẩu", referrer: "no-referrer" };

export default function Page() {
  if (!backendAuthEnabled) notFound();
  return <ResetPasswordForm />;
}
