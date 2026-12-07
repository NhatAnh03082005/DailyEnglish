import { describe, expect, it } from "vitest";

import { createMockStore } from "../store";
import { attemptScore, finalizeAttempt, newAttempt } from "./attempts";

describe("mock attempts", () => {
  it("scores only answered questions and records a single reward when submitted twice", () => {
    const data = createMockStore("test").read();
    const attempt = newAttempt("Part 5", "toeic", "reading", 2, "practice", null);
    attempt.answers = { 0: 0, 1: 1, 2: 0 };
    data.attempts[attempt.id] = attempt;
    const beforeXp = data.xp;
    const beforeHistory = data.activities.length;
    expect(attemptScore(attempt)).toEqual({ correct: 2, total: 5, xp: 50 });

    finalizeAttempt(data, attempt.id, 1000);
    finalizeAttempt(data, attempt.id, 2000);

    expect(attempt.submittedAt).toBe(1000);
    expect(data.xp).toBe(beforeXp + 50);
    expect(data.activities).toHaveLength(beforeHistory + 1);
  });

  it("scores the selected question subset when retrying mistakes", () => {
    const attempt = newAttempt("Reading", "ielts", "reading", 1, "practice", null);
    attempt.questionIndexes = [2];
    attempt.answers = { 0: 2 };
    expect(attemptScore(attempt)).toEqual({ correct: 1, total: 1, xp: 50 });
  });
});
