import type { MockData } from "../store";
import type { Exam } from "../types";
import { questionsFor, type Skill } from "./questions";

export type Attempt = {
  id: string;
  title: string;
  exam: Exam;
  skill: Skill;
  mode: "practice" | "simulation";
  target: number;
  duration: number | null;
  startedAt: number;
  submittedAt?: number;
  answers: Record<number, number>;
  flags: number[];
  index: number;
  questionIndexes?: number[];
};

export function attemptQuestions(attempt: Attempt) {
  const list = questionsFor(attempt.exam, attempt.skill);
  return attempt.questionIndexes ? attempt.questionIndexes.map((index) => list[index]).filter(Boolean) : list;
}

export function attemptScore(attempt: Attempt) {
  const list = attemptQuestions(attempt);
  const correct = list.filter((question, index) => attempt.answers[index] === question.correct).length;
  return { correct, total: list.length, xp: 20 + (correct >= attempt.target ? 30 : 0) };
}

export function finalizeAttempt(data: MockData, id: string, submittedAt = Date.now()) {
  const attempt = data.attempts[id];
  if (!attempt || attempt.submittedAt) return;
  attempt.submittedAt = submittedAt;
  const score = attemptScore(attempt);
  data.xp += score.xp;
  data.activities.unshift({ title: attempt.title, score: `${score.correct}/${score.total}`, at: submittedAt, xp: score.xp });
}

export function newAttempt(
  title: string, exam: Exam, skill: Skill, target: number,
  mode: Attempt["mode"], duration: number | null,
): Attempt {
  return { id: crypto.randomUUID(), title, exam, skill, target, mode, duration, startedAt: Date.now(), answers: {}, flags: [], index: 0 };
}

export function examRoute(attempt: Attempt, screen: Skill | "results" | "mistakes" = attempt.skill) {
  return `/app/attempts/${encodeURIComponent(attempt.id)}/${screen}?exam=${attempt.exam}`;
}

export function seedPractice(now: number) {
  const completed: Attempt = {
    id: "business-travel-sample", title: "TOEIC Part 5 · Business Travel", exam: "toeic", skill: "reading",
    mode: "practice", target: 3, duration: null, startedAt: now - 86_400_000, submittedAt: now - 85_500_000,
    answers: { 0: 0, 1: 1, 2: 2, 3: 0 }, flags: [], index: 0,
  };
  const draft: Attempt = {
    id: "recruitment-sample", title: "TOEIC Part 5 · Recruitment", exam: "toeic", skill: "reading",
    mode: "practice", target: 4, duration: null, startedAt: now - 3600_000, answers: { 0: 0, 1: 1 }, flags: [2], index: 2,
  };
  return {
    attempts: { [completed.id]: completed, [draft.id]: draft },
    bookmarks: [completed.title],
    activities: [{ title: completed.title, score: "3/5", at: completed.submittedAt ?? now, xp: 50 }],
  };
}
