import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";

async function request(path, status, { cookie, body, headers, method = body ? "POST" : "GET" } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method,
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const payload = (response.headers.get("content-type") ?? "").includes("json") ? await response.json() : null;
  assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(payload)}`);
  return { response, payload };
}

async function register() {
  const { response } = await request("/auth/register", 201, {
    body: { email: `practice-scope-${randomUUID()}@example.test`, displayName: "Kiểm thử B6.1", password: randomUUID() },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([register(), register()]);
const query = filter => "/practice-tests?" + new URLSearchParams(filter);
const catalog = async filter => (await request(query(filter), 200, { cookie })).payload;
const load = async id => (await request(`/attempts/${id}`, 200, { cookie })).payload;
const start = async (test, target = 4, status = 201) => (await request("/attempts", status, {
  cookie, body: { testId: test.id, selection: test.selection, targetCorrect: target, mode: "simulation" },
})).payload;
const ids = attempt => attempt.questions.map(question => question.id);

async function checkScope(filter, count, minutes) {
  const [test] = await catalog(filter);
  assert.equal(test.questionCount, count, JSON.stringify(filter));
  assert.equal(test.selection.scope, filter.scope);
  const started = await start(test);
  assert.equal(started.questions.length, count);
  assert.equal(new Set(ids(started)).size, count);
  assert.deepEqual(started.questions.map(question => question.order), Array.from({ length: count }, (_, index) => index + 1));
  assert.deepEqual((await load(started.id)).questions, started.questions);
  if (minutes) assert.equal(Date.parse(started.expiresAt) - Date.parse(started.startedAt), minutes * 60000);
  const resumed = await start(test, 1);
  assert.equal(resumed.id, started.id);
  assert.equal(resumed.targetCorrect, 4);
  assert.equal((await catalog(filter))[0].activeAttemptId, started.id);
  return started;
}

const toeic = { exam: "toeic", collection: "dailyenglish" };
await request(query({ ...toeic, scope: "full" }), 401);
await request(query({ ...toeic, scope: "mini", skill: "listening", part: 7, questionCount: 25 }), 400, { cookie });
const full = await checkScope({ ...toeic, scope: "full" }, 200, 50);
assert.equal(full.toeicPhase, "listening");
const byPart = [6, 25, 39, 30, 30, 16, 54];
assert.deepEqual(byPart.map((_, index) => full.questions.filter(question => question.part === index + 1).length), byPart);
assert.ok(full.questions.slice(0, 100).every(question => question.listening));
assert.ok(full.questions.slice(0, 31).every(question => question.options.every(option => option.text === "")));
assert.ok(full.questions.slice(146).every(question => question.passage));
await request(`/attempts/${full.id}`, 404, { cookie: other });

const listening = await checkScope({ ...toeic, scope: "skill", skill: "listening" }, 100, 45);
const reading = await checkScope({ ...toeic, scope: "skill", skill: "reading" }, 100, 75);
assert.equal(new Set([listening.id, reading.id, full.id]).size, 3);
assert.deepEqual(ids(listening), ids(full).slice(0, 100));
assert.deepEqual(ids(reading), ids(full).slice(100));
const clip = full.questions[0].listening;
const audio = await request(`/attempts/${full.id}/media/${clip.id}/audio`, 206,
  { cookie, headers: { Range: "bytes=0-63" } });
assert.equal((await audio.response.arrayBuffer()).byteLength, 64);
const image = await request(`/attempts/${full.id}/media/${clip.id}/image`, 206,
  { cookie, headers: { Range: "bytes=0-63" } });
assert.equal(image.response.headers.get("content-type"), "image/png");
await request(`/attempts/${reading.id}/media/${clip.id}/audio`, 404, { cookie });

const fullPath = `/attempts/${full.id}`;
const listeningAnswer = { questionId: full.questions[0].id, answer: "A", baseRevision: 0, clientMutationId: randomUUID() };
await request(`${fullPath}/answers`, 200, { cookie, body: listeningAnswer });
await request(`${fullPath}/complete-listening`, 404, { cookie: other, method: "POST" });
await request(`/attempts/${listening.id}/complete-listening`, 400, { cookie, method: "POST" });
let readingDeadline;
for (let retry = 0; retry < 2; retry++) {
  const { payload: advanced } = await request(`${fullPath}/complete-listening`, 200, { cookie, method: "POST" });
  assert.equal(advanced.toeicPhase, "reading");
  assert.equal(advanced.fullListeningClipId, undefined);
  const remaining = Date.parse(advanced.expiresAt) - Date.parse(advanced.serverNow);
  assert(remaining <= 70 * 60000 && remaining >= 70 * 60000 - 10000);
  readingDeadline ??= advanced.expiresAt;
  assert.equal(advanced.expiresAt, readingDeadline);
  assert.deepEqual(advanced.answers, [{ questionId: listeningAnswer.questionId, answer: "A" }]);
}
const reopenedFull = await load(full.id);
assert.equal(reopenedFull.toeicPhase, "reading");
assert.equal(reopenedFull.expiresAt, readingDeadline);
await request(`${fullPath}/answers`, 200, { cookie, body: listeningAnswer });
const { payload: lockedListening } = await request(`${fullPath}/answers`, 409, { cookie,
  body: { ...listeningAnswer, answer: "B", baseRevision: 1, clientMutationId: randomUUID() } });
assert.equal(lockedListening.code, "listening_completed");
await request(`${fullPath}/media/${clip.id}/audio`, 404, { cookie });
await request(`${fullPath}/answers`, 200, { cookie, body: {
  questionId: full.questions[100].id, answer: "B", baseRevision: 1, clientMutationId: randomUUID(),
} });

function checkCompleteGroups(source, selected) {
  const selectedIds = new Set(ids(selected));
  for (const question of selected.questions) {
    const group = question.listening?.id ?? question.passage?.id;
    if (group) assert.ok(source.questions.filter(item => (item.listening?.id ?? item.passage?.id) === group)
      .every(item => selectedIds.has(item.id)), `Group ${group} was split`);
  }
}

for (const skill of ["listening", "reading"]) {
  for (const questionCount of [10, 25, 50]) {
    const mini = await checkScope({ ...toeic, scope: "mini", skill, questionCount }, questionCount);
    checkCompleteGroups(full, mini);
  }
}

const [unavailable] = await catalog({ ...toeic, scope: "mini", skill: "listening", part: 3, questionCount: 10 });
assert.equal(unavailable.questionCount, 0);
assert.deepEqual(unavailable.availableQuestionCounts.slice(0, 3), [3, 6, 9]);
assert.equal((await start(unavailable, 1, 400)).code, "selection_unavailable");
const [tooHigh] = await catalog({ ...toeic, scope: "mini", skill: "reading", part: 5, questionCount: 10 });
assert.equal((await start(tooHigh, 11, 400)).code, "invalid_target");
const mini = await start(tooHigh);
const answerPath = `/attempts/${mini.id}/answers`;
await request(answerPath, 400, { cookie, body: { questionId: reading.questions[99].id, answer: "A", baseRevision: 0, clientMutationId: randomUUID() } });
await request(answerPath, 200, { cookie, body: { questionId: mini.questions[0].id, answer: "A", baseRevision: 0, clientMutationId: randomUUID() } });
assert.equal((await load(mini.id)).answers[0].answer, "A");
const { payload: miniResult } = await request(`/attempts/${mini.id}/submit`, 200,
  { cookie, method: "POST", headers: { "Idempotency-Key": randomUUID() } });
assert.equal(miniResult.totalCount, 10);

for (const [filter, count, type] of [
  [{ exam: "ielts", collection: "dailyenglish", skill: "reading", track: "academic" }, 13, "matching-headings"],
  [{ exam: "ielts", collection: "dailyenglish", skill: "reading", track: "general" }, 13, "true-false-not-given"],
  [{ exam: "ielts", collection: "dailyenglish", skill: "listening" }, 10, "form-completion"],
]) {
  const [test] = await catalog(filter);
  const source = await start(test);
  const miniTest = await checkScope({ ...filter, scope: "mini", questionCount: count }, count);
  checkCompleteGroups(source, miniTest);
  const typedCount = source.questions.filter(question => question.questionType === type).length;
  assert.ok(typedCount >= 4);
  const typed = await checkScope({ ...filter, scope: "type", questionType: type }, typedCount);
  assert.ok(typed.questions.every(question => question.questionType === type && (question.passage || question.listening)));
  assert.equal(new Set([typed.id, miniTest.id, source.id]).size, 3);
}
console.log("B6.1 passed: TOEIC 200/100/mini, IELTS mini/type, saved scope and order, unavailable sizes, media, reopen and isolated attempts.");
