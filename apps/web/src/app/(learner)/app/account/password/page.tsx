import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChangePasswordForm } from "@/features/auth/PasswordForms";
import { StudyPage } from "@/features/vocabulary/StudyPage";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";
import { routes } from "@/shared/lib/routes";

export const metadata: Metadata = { title: "Đổi mật khẩu" };

export default async function Page() {
  if (!backendAuthEnabled) notFound();
  const { displayName, initials, role } = await requireSession(routes.changePassword);
  return <StudyPage viewer={{ displayName, initials, role }} active="progress"><ChangePasswordForm /></StudyPage>;
}
