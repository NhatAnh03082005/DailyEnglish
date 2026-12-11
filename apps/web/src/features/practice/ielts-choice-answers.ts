import type { Question } from "@/shared/api/generated/model";

export function groupSelections(members: Question[], answers: Record<string, string>) {
  const labels = new Set(members[0].options.map(option => option.id));
  const stored = answers[members[0].id];
  let selected: unknown[] = members.map(question => answers[question.id]);
  if (stored?.startsWith("[")) {
    const packed: unknown = JSON.parse(stored);
    selected = Array.isArray(packed) ? packed : [];
  }
  return [...new Set(selected.filter((label): label is string => typeof label === "string" && labels.has(label)))];
}

export function answeredQuestions(questions: Question[], answers: Record<string, string>) {
  const answered = new Set<string>();
  const grouped = new Map<string, Question[]>();
  for (const question of questions) {
    if (!question.choiceGroup) {
      if (answers[question.id]) answered.add(question.id);
      continue;
    }
    const members = grouped.get(question.choiceGroup.id);
    if (members) members.push(question);
    else grouped.set(question.choiceGroup.id, [question]);
  }
  for (const members of grouped.values()) {
    const count = groupSelections(members, answers).length;
    for (const question of members.slice(0, count)) answered.add(question.id);
  }
  return answered;
}
