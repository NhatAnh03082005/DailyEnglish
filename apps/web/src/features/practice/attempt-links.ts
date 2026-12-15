export type AttemptScreen = "listening" | "reading";

export function practiceTestTitle(title: string, exam: string) {
  const prefix = /^\(Old format\)\s+/i;
  const oldFormat = exam === "toeic" && prefix.test(title);
  return { title: oldFormat ? title.replace(prefix, "") : title, oldFormat };
}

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
