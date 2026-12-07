import { openDB, type DBSchema } from "idb";

import type { AnswerConflict, SaveAnswerRequest } from "@/shared/api/generated/model";

export type PendingAnswer = { mutation: SaveAnswerRequest; after?: string; conflict?: AnswerConflict };
export type PartFiveDraft = { pending: PendingAnswer[]; submitKey?: string };

interface DraftDatabase extends DBSchema {
  attempts: { key: string; value: PartFiveDraft };
}

let database: ReturnType<typeof openDB<DraftDatabase>> | undefined;

export async function partFiveDraft(key: string, change?: (draft: PartFiveDraft) => void) {
  const db = await (database ??= openDB<DraftDatabase>("dailyenglish-part-five", 1, {
    upgrade(db) { db.createObjectStore("attempts"); },
  }).catch(error => { database = undefined; throw error; }));
  if (!change) return (await db.get("attempts", key)) ?? { pending: [] };
  const tx = db.transaction("attempts", "readwrite");
  const draft = (await tx.store.get(key)) ?? { pending: [] };
  change(draft);
  if (draft.pending.length || draft.submitKey) await tx.store.put(draft, key);
  else await tx.store.delete(key);
  await tx.done;
  return draft;
}
