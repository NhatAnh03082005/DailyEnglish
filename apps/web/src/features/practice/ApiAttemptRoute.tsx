import { notFound } from "next/navigation";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";
import type { DemoQuery } from "@/features/demo/demo-routes";
import { PracticeAttempt, PracticeReview } from "./PracticeAttemptPages";
import type { AttemptScreen } from "./attempt-links";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function usesApiAttempt(id: string, query: DemoQuery) {
  return query.source === "api" || (backendAuthEnabled && !query.exam && uuid.test(id));
}

export async function ApiAttemptRoute({ id, screen, showAll }: { id: string; screen: AttemptScreen | "results" | "mistakes"; showAll?: boolean }) {
  if (!backendAuthEnabled || !uuid.test(id)) notFound();
  const session = await requireSession(`/app/attempts/${id}/${screen}?source=api${showAll ? "&review=all" : ""}`);
  return screen === "reading" || screen === "listening"
    ? <PracticeAttempt key={`${id}:${screen}`} id={id} accountId={session.userId} screen={screen} />
    : <PracticeReview key={`${id}:${screen}`} id={id} screen={screen} showAll={showAll}
        viewer={{ initials: session.initials, displayName: session.displayName, role: session.role }} />;
}
