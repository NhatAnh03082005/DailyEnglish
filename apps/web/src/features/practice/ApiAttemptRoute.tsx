import { notFound } from "next/navigation";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";
import type { DemoQuery } from "@/features/demo/demo-routes";
import { PartFiveReading, PartFiveReview } from "./PartFivePages";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function usesApiAttempt(id: string, query: DemoQuery) {
  return query.source === "api" || (backendAuthEnabled && !query.exam && uuid.test(id));
}

export async function ApiAttemptRoute({ id, screen }: { id: string; screen: "reading" | "results" | "mistakes" }) {
  if (!backendAuthEnabled || !uuid.test(id)) notFound();
  const session = await requireSession(`/app/attempts/${id}/${screen}?source=api`);
  return screen === "reading" ? <PartFiveReading id={id} accountId={session.userId} /> : <PartFiveReview id={id} screen={screen} />;
}
