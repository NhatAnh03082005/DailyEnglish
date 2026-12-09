import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const fixtures = JSON.parse(await readFile(new URL("../backend/DailyEnglish.Api/Catalog/Media/IeltsReading/samples.json", import.meta.url)));

async function request(path, status, { cookie, body, key, method = body ? "POST" : "GET" } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method,
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }),
      ...(key && { "Idempotency-Key": key }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, `${method} ${path}`);
  return response;
}

async function register() {
  const response = await request("/auth/register", 201, { body: {
    email: `ielts-${randomUUID()}@example.test`, displayName: "Kiểm thử IELTS Reading", password: randomUUID(),
  } });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([register(), register()]);
await request("/practice-tests?exam=ielts&track=academic", 401);
await request("/practice-tests?exam=ielts&track=invalid", 400, { cookie });
await request("/practice-tests?exam=ielts&track=academic&part=4", 400, { cookie });
const startedIds = new Set();
for (const { track, sections } of fixtures) {
  const catalog = async (part = 0) =>
    (await request(`/practice-tests?exam=ielts&track=${track}&part=${part}`, 200, { cookie })).json();
  const [test] = await catalog();
  assert.equal(test.track, track);
  assert.equal(test.part, 0);
  assert.equal(test.questionCount, 40);
  assert.equal(test.status, "new");
  assert.ok(!startedIds.has(test.id));
  startedIds.add(test.id);
  for (const [i, section] of sections.entries()) {
    const [entry] = await catalog(i + 1);
    assert.equal(entry.track, track);
    assert.equal(entry.questionCount, section.questions.length);
  }

  const body = { testId: test.id, targetCorrect: 30, mode: "simulation", timeLimitMinutes: null };
  await request("/attempts", 400, { cookie, body: { ...body, targetCorrect: 41 } });
  const attempt = await (await request("/attempts", 201, { cookie, body })).json();
  const path = `/attempts/${attempt.id}`;
  assert.equal(Date.parse(attempt.expiresAt) - Date.parse(attempt.startedAt), 60 * 60 * 1000);
  assert.equal(new Set(attempt.questions.map(question => question.passage.id)).size, 3);
  assert.equal(new Set(attempt.questions.map(question => question.questionType)).size, 4);
  assert.ok(attempt.questions.every(question => !("acceptedAnswers" in question) && !("correctLabel" in question)));
  await request(path, 404, { cookie: other });
  await request(path + "/result", 409, { cookie });
  const completion = attempt.questions.find(question => question.questionType === "completion");
  const mutation = (questionId, answer, baseRevision) => ({ questionId, answer, baseRevision, clientMutationId: randomUUID() });
  await request(path + "/answers", 400, { cookie, body: mutation(completion.id, "too many words", 0) });
  await request(path + "/answers", 400, { cookie, body: mutation(attempt.questions[0].id, "wrong label", 0) });

  const answerKey = sections.flatMap(section => section.questions);
  let revision = 0;
  const save = async (questionId, answer) => {
    const receipt = await (await request(path + "/answers", 200, { cookie, body: mutation(questionId, answer, revision) })).json();
    revision = receipt.serverRevision;
  };
  await save(completion.id, "temporary");
  await save(completion.id, "");
  const cleared = await (await request(path, 200, { cookie })).json();
  assert.equal(cleared.answers.find(answer => answer.questionId === completion.id).answer, "");
  for (let index = 0; index < 30; index++) {
    const item = answerKey[index];
    await save(attempt.questions[index].id, item.correct ?? `  ${item.accepted[0].toUpperCase()}  `);
  }
  const reloaded = await (await request(path, 200, { cookie })).json();
  assert.deepEqual(reloaded.questions, attempt.questions);
  assert.equal(reloaded.answers.length, 30);
  const resumed = await (await request("/attempts", 201, { cookie, body: { ...body, targetCorrect: 10 } })).json();
  assert.equal(resumed.id, attempt.id);
  assert.equal(resumed.targetCorrect, 30);

  const submit = { cookie, key: randomUUID(), method: "POST" };
  const result = await (await request(path + "/submit", 200, submit)).json();
  assert.equal(result.correctCount, 30);
  assert.equal(result.totalCount, 40);
  assert.equal(result.readingBand, track === "academic" ? 7 : 6);
  assert.equal(result.targetMet, true);
  assert.equal(result.awardedXp, result.rewards.reduce((sum, reward) => sum + reward.xp, 0));
  assert.deepEqual(await (await request(path + "/submit", 200, submit)).json(), result);
  assert.deepEqual(await (await request(path + "/result", 200, { cookie })).json(), result);
  const mistakes = await (await request(path + "/mistakes", 200, { cookie })).json();
  assert.equal(mistakes.length, 10);
  assert.equal(mistakes.find(question => question.order === 35).correctText, answerKey[34].accepted[0]);
  assert.equal((await catalog())[0].latestAttemptId, attempt.id);

  const [passage] = await catalog(1);
  const short = await (await request("/attempts", 201, { cookie, body: { testId: passage.id, targetCorrect: 1, mode: "practice" } })).json();
  assert.equal(short.test.part, 1);
  assert.equal(new Set(short.questions.map(question => question.passage.id)).size, 1);
  const shortResult = await (await request(`/attempts/${short.id}/submit`, 200, { ...submit, key: randomUUID() })).json();
  assert.equal(shortResult.totalCount, 13);
  assert.ok(!("readingBand" in shortResult));
  console.log(`IELTS ${track}: 4 question types, autosave, 30/40 → band ${result.readingBand.toFixed(1)}, and separate passage practice passed.`);
}
