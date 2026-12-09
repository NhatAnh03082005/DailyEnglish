export type AttemptScreen = "listening" | "reading";

export function practiceScreen(test: {
  exam: string;
  part: number;
  skill?: string | null;
  selection?: { skill?: string | null } | null;
}): AttemptScreen {
  return test.skill === "listening" || test.selection?.skill === "listening" ||
    (test.exam === "toeic" && test.part > 0 && test.part < 5) ? "listening" : "reading";
}

export function practiceAttemptHref(id: string, screen: AttemptScreen | "results" | "mistakes") {
  return `/app/attempts/${encodeURIComponent(id)}/${screen}?source=api`;
}
