import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { examFromQuery, type DemoQuery } from "@/features/demo/demo-routes";
import { ApiAttemptRoute, usesApiAttempt } from "@/features/practice/ApiAttemptRoute";

export const metadata: Metadata = { title: "Bài làm Listening" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<DemoQuery>;
}) {
  const [{ attemptId }, query] = await Promise.all([params, searchParams]);
  if (usesApiAttempt(attemptId, query)) return <ApiAttemptRoute id={attemptId} screen="listening" />;
  return <DemoPage screen="exam-listening" attemptId={attemptId} exam={examFromQuery(query, "toeic")} />;
}
