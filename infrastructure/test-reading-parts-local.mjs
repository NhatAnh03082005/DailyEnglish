import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";

async function request(path, expected, { cookie, body, key, method = body ? "POST" : "GET" } = {}) {
  const response = await fetch(`${origin}/api/backend${path}`, {
    method,
    headers: {
      Origin: origin,
      ...(cookie && { Cookie: cookie }),
      ...(body && { "Content-Type": "application/json" }),
      ...(key && { "Idempotency-Key": key }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, expected, `${method} ${path}`);
  return response;
}

async function learner() {
  const response = await request("/auth/register", 201, {
    body: { email: `reading-${randomUUID()}@example.test`, displayName: "Kiểm thử TOEIC Reading", password: randomUUID() },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([learner(), learner()]);
const samples = [
  { part: 6, title: "Parcel Pickup", answers: ["B", "D", "A", "C"], documents: [1, 1, 1, 1], mode: "simulation" },
  { part: 7, title: "Workplace Messages", answers: ["C", "A", "D", "B", "C"], documents: [1, 1, 3, 3, 3], mode: "practice" },
];
let awardedXp = 0;
for (const { part, title, answers, documents, mode } of samples) {
  const catalogPath = `/practice-tests?exam=toeic&part=${part}`;
  await request(catalogPath, 401);
  const catalog = async () => (await request(catalogPath, 200, { cookie })).json();
  const tests = await catalog();
  assert.ok(tests.every(item => item.part === part && item.exam === "toeic"));
  const sample = tests.find(item => item.title === `TOEIC Part ${part} · ${title}`);
  assert.equal(sample.questionCount, answers.length);
  assert.equal(sample.status, "new");
  const setup = { testId: sample.id, targetCorrect: answers.length - 1, mode, timeLimitMinutes: null };
  await request("/attempts", 400, { cookie, body: { ...setup, targetCorrect: answers.length + 1 } });
  const attempt = await (await request("/attempts", 201, { cookie, body: setup })).json();
  assert.equal(attempt.targetCorrect, setup.targetCorrect);
  assert.equal(attempt.test.part, part);
  if (mode === "simulation") {
    assert.equal(Date.parse(attempt.expiresAt) - Date.parse(attempt.startedAt), sample.suggestedMinutes * 60000);
  } else assert.equal(attempt.expiresAt, null);

  assert.deepEqual(attempt.questions.map(q => q.passage.documents.length), documents);
  assert.equal(attempt.questions[0].passage.id, attempt.questions[1].passage.id);
  if (part === 6) {
    assert.match(attempt.questions[0].passage.documents[0], /_____ \[1\]/);
    assert.match(attempt.questions[2].options[0].text, /collect your parcels before this deadline/);
  } else {
    assert.notEqual(attempt.questions[1].passage.id, attempt.questions[2].passage.id);
    assert.match(attempt.questions[2].passage.documents[2], /Dispatch confirmation/);
  }
  assert.ok(attempt.questions.every(q => q.options.length === 4 && !("correctLabel" in q) && !("explanation" in q)));

  const path = `/attempts/${attempt.id}`;
  await request(path, 404, { cookie: other });
  await request(path + "/result", 409, { cookie });
  assert.equal((await catalog()).find(item => item.id === sample.id).activeAttemptId, attempt.id);
  const savedAnswers = answers.with(0, "A");
  for (const [index, answer] of savedAnswers.entries()) {
    const receipt = await (await request(path + "/answers", 200, { cookie, body: {
      questionId: attempt.questions[index].id, answer, baseRevision: index, clientMutationId: randomUUID(),
    } })).json();
    assert.equal(receipt.serverRevision, index + 1);
  }
  const reloaded = await (await request(path, 200, { cookie })).json();
  assert.deepEqual(reloaded.questions, attempt.questions);
  assert.deepEqual(reloaded.answers.map(a => a.answer).sort(), savedAnswers.toSorted());
  const resumed = await (await request("/attempts", 201, { cookie, body: { ...setup, targetCorrect: 1 } })).json();
  assert.equal(resumed.id, attempt.id);
  assert.equal(resumed.targetCorrect, setup.targetCorrect);

  const submit = { cookie, key: randomUUID(), method: "POST" };
  const result = await (await request(path + "/submit", 200, submit)).json();
  assert.equal(result.correctCount, answers.length - 1);
  assert.equal(result.totalCount, answers.length);
  assert.equal(result.targetMet, true);
  assert.equal(result.awardedXp, result.rewards.reduce((sum, reward) => sum + reward.xp, 0));
  awardedXp += result.awardedXp;
  assert.deepEqual(await (await request(path + "/submit", 200, submit)).json(), result);
  assert.deepEqual(await (await request(path + "/result", 200, { cookie })).json(), result);
  const mistakes = await (await request(path + "/mistakes", 200, { cookie })).json();
  assert.equal(mistakes.length, 1);
  assert.equal(mistakes[0].correctAnswer, answers[0]);
  assert.deepEqual(mistakes[0].passage, attempt.questions[0].passage);
  const completed = (await catalog()).find(item => item.id === sample.id);
  assert.equal(completed.status, "completed");
  assert.equal(completed.latestAttemptId, attempt.id);
  assert.equal(completed.latestCorrect, result.correctCount);
  console.log(`Part ${part}: passages, target, autosave, resume, submit and results passed (${result.correctCount}/${result.totalCount}).`);
}

const summary = await (await request("/progress/summary", 200, { cookie })).json();
assert.equal(summary.completedAttempts, 2);
assert.equal(summary.totalXp, awardedXp);
