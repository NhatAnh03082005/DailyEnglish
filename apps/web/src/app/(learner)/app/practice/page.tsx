import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DemoPage } from "@/features/demo/DemoPage";
import { examFromQuery, type DemoQuery } from "@/features/demo/demo-routes";
import { AppShell } from "@/features/navigation/AppShell";
import { writingPreviewEnabled } from "@/features/writing/config";
import { WritingCatalog } from "@/features/writing/WritingCatalog";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";
import { routes } from "@/shared/lib/routes";

export const metadata: Metadata = { title: "Chọn bài luyện" };

export default async function PracticePage({ searchParams }: { searchParams: Promise<DemoQuery> }) {
  const query = await searchParams;
  const exam = examFromQuery(query);
  if (exam === "ielts" && query.skill === "writing") {
    const track = query.track === "general" ? "general" : "academic";
    if (!writingPreviewEnabled || !backendAuthEnabled) {
      redirect(`/app/practice?exam=ielts&skill=reading&track=${track}`);
    }
    const task = query.task === "1" ? 1 : query.task === "2" ? 2 : undefined;
    const session = await requireSession(`${routes.writing}&track=${track}${task ? `&task=${task}` : ""}`);
    return <AppShell session={session}><WritingCatalog key={`${track}:${task}`} track={track} task={task} /></AppShell>;
  }
  const scope = query.scope;
  const practiceScope = scope === "mini" || (exam === "toeic" && (scope === "full" || scope === "skill"))
    || (exam === "ielts" && scope === "type") ? scope : undefined;
  const toeicPart = exam === "toeic" && typeof query.part === "string" && /^[1-7]$/.test(query.part) ? query.part : undefined;
  const part = practiceScope ? undefined : toeicPart;
  const ieltsSkill = exam === "ielts" ? (query.skill === "listening" ? "listening" : "reading") : undefined;
  const readingTrack = ieltsSkill === "reading" ? (query.track === "general" ? "general" : "academic") : undefined;
  const sections = ieltsSkill === "listening" ? /^[1-4]$/ : /^[1-3]$/;
  const ieltsSection = ieltsSkill && typeof query.part === "string" && sections.test(query.part) ? query.part : undefined;
  return <DemoPage screen="practice" exam={exam} part={part} readingTrack={readingTrack} ieltsSection={ieltsSection}
    ieltsSkill={ieltsSkill} practiceScope={practiceScope} miniPart={practiceScope === "mini" ? toeicPart : undefined}
    practiceSkill={query.skill === "reading" || query.skill === "listening" ? query.skill : undefined}
    practiceQuestionCount={typeof query.questionCount === "string" && /^\d{1,2}$/.test(query.questionCount) ? query.questionCount : undefined}
    practiceQuestionType={typeof query.questionType === "string" ? query.questionType : undefined}
    catalogSearch={typeof query.q === "string" ? query.q.slice(0, 120) : undefined}
    catalogCollection={typeof query.collection === "string" ? query.collection : undefined}
    catalogStatus={typeof query.status === "string" ? query.status : undefined}
    catalogSort={typeof query.sort === "string" ? query.sort : undefined}
    catalogSavedOnly={query.savedOnly === "true"} />;
}
