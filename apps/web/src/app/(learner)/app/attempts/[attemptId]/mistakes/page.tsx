import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { ApiAttemptRoute, usesApiAttempt } from "@/features/practice/ApiAttemptRoute";
import { examFromQuery, type DemoQuery } from "@/features/demo/demo-routes";

export const metadata: Metadata = { title: "Câu sai" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<DemoQuery>;
}) {
  const [{ attemptId }, query] = await Promise.all([params, searchParams]);
  if (usesApiAttempt(attemptId, query)) return <ApiAttemptRoute id={attemptId} screen="mistakes" showAll={query.review === "all"} />;
  return <DemoPage screen="mistakes" attemptId={attemptId} exam={examFromQuery(query, "toeic")} />;
}
