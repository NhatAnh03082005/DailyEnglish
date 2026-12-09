import { notFound } from "next/navigation";
import { AppShell } from "@/features/navigation/AppShell";
import { writingPreviewEnabled } from "@/features/writing/config";
import { WritingEditor } from "@/features/writing/WritingEditor";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata = { title: "Bài viết IELTS" };

export default async function Page({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  if (!writingPreviewEnabled || !backendAuthEnabled || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(attemptId)) notFound();
  const session = await requireSession(`/app/writing/${attemptId}`);
  return <AppShell session={session}><WritingEditor key={attemptId} attemptId={attemptId} accountId={session.userId} /></AppShell>;
}
