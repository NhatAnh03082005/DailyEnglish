import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const manifest = new URL("../backend/DailyEnglish.Api/Catalog/Media/Listening/ielts-samples.json", import.meta.url);
const sections = JSON.parse(await readFile(manifest));
const answerKey = sections.flatMap(section => section.questions);

async function request(path, status, { cookie, body, headers, method = body ? "POST" : "GET" } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method,
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, `${method} ${path}`);
  return response;
}

async function register() {
  const response = await request("/auth/register", 201, {
    body: { email: `ielts-audio-${randomUUID()}@example.test`, displayName: "Kiểm thử IELTS Listening", password: randomUUID() },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([register(), register()]);
const catalogPath = "/practice-tests?exam=ielts&skill=listening";
await request(catalogPath, 401);
await request(`${catalogPath}&part=5`, 400, { cookie });
await request(`${catalogPath}&track=academic`, 400, { cookie });
const [full] = await (await request(catalogPath, 200, { cookie })).json();
assert.equal(full.track, undefined);
assert.equal(full.skill, "listening");
assert.equal(full.questionCount, 40);
assert.equal(full.part, 0);
const partTests = await Promise.all(sections.map(async (_, i) => {
  const [test] = await (await request(`${catalogPath}&part=${i + 1}`, 200, { cookie })).json();
  assert.equal(test.part, i + 1);
  assert.equal(test.skill, "listening");
  assert.equal(test.questionCount, 10);
  return test;
}));
const body = { testId: full.id, mode: "simulation", targetCorrect: 30, timeLimitMinutes: null };
const attempt = await (await request("/attempts", 201, { cookie, body })).json();
const attemptPath = `/attempts/${attempt.id}`;
assert.equal(Date.parse(attempt.expiresAt) - Date.parse(attempt.startedAt), 30 * 60000);
assert.equal(new Set(attempt.questions.map(q => q.questionType)).size, 4);
assert.ok(attempt.questions.every(q => !q.passage && !("acceptedAnswers" in q) && !("correctLabel" in q)));
await request(attemptPath + "/transcripts", 409, { cookie });
await request(attemptPath + "/transcripts", 404, { cookie: other });

for (const [index, section] of sections.entries()) {
  const questions = attempt.questions.slice(index * 10, (index + 1) * 10);
  assert.ok(questions.every(q => q.listening.id === section.clipId && q.listening.title.includes(section.title)));
  const api = `${attemptPath}/media/${section.clipId}/audio`;
  await request(api, 401);
  await request(api, 404, { cookie: other });
  const media = await request(api, 206, { cookie, headers: { Range: "bytes=0-255" } });
  assert.equal(media.headers.get("content-type"), "audio/mpeg");
  assert.match(media.headers.get("content-range"), /^bytes 0-255\/\d+$/);
  assert.deepEqual(Buffer.from(await media.arrayBuffer()),
    (await readFile(new URL(`${section.clipId}.mp3`, manifest))).subarray(0, 256));
}

let revision = 0;
async function answer(index, value, status = 200) {
  const response = await request(attemptPath + "/answers", status, { cookie, body: {
    questionId: attempt.questions[index].id, answer: value, baseRevision: revision, clientMutationId: randomUUID(),
  } });
  if (status === 200) revision = (await response.json()).serverRevision;
}
await answer(0, "word limit failure", 400);
await answer(10, "D", 400);
await answer(0, "temporary");
await answer(0, "");
const cleared = await (await request(attemptPath, 200, { cookie })).json();
assert.equal(cleared.answers[0].answer, "");
for (const index of [...Array(29).keys(), 30]) {
  const key = answerKey[index];
  await answer(index, key.correct ?? `  ${key.accepted[0].toUpperCase()}  `);
}

const resumed = await (await request("/attempts", 201, { cookie, body: { ...body, targetCorrect: 12 } })).json();
assert.equal(resumed.id, attempt.id);
assert.equal(resumed.targetCorrect, 30);
assert.ok(resumed.answers.some(a => a.answer === "FOSTER"));
assert.ok(resumed.answers.some(a => a.answer === "12"));

const submit = { cookie, method: "POST", headers: { "Idempotency-Key": randomUUID() } };
const result = await (await request(attemptPath + "/submit", 200, submit)).json();
assert.equal(result.correctCount, 30);
assert.equal(result.totalCount, 40);
assert.equal(result.listeningBand, 7);
assert.equal(result.readingBand, undefined);
assert.equal(result.targetMet, true);
assert.deepEqual(await (await request(attemptPath + "/submit", 200, submit)).json(), result);
assert.deepEqual(await (await request(attemptPath + "/result", 200, { cookie })).json(), result);
const transcripts = await (await request(attemptPath + "/transcripts", 200, { cookie })).json();
assert.deepEqual(transcripts.map(t => t.clipId), sections.map(s => s.clipId));
assert.match(transcripts[0].lines[0], /Foster/);
assert.match(transcripts[3].lines.at(-1), /September/);
const mistakes = await (await request(attemptPath + "/mistakes", 200, { cookie })).json();
assert.equal(mistakes.length, 10);
assert.equal(mistakes.find(q => q.order === 39).correctText, "fibre / fiber");

const part = await (await request("/attempts", 201, { cookie, body: {
  testId: partTests[3].id, mode: "practice", targetCorrect: 1, timeLimitMinutes: null,
} })).json();
assert.ok(part.questions.every(q => q.listening.id === sections[3].clipId));
await request(`/attempts/${part.id}/media/${sections[0].clipId}/audio`, 404, { cookie });
await request(`/attempts/${part.id}/answers`, 200, { cookie, body: {
  questionId: part.questions[8].id, answer: "fiber", baseRevision: 0, clientMutationId: randomUUID(),
} });
const partResult = await (await request(`/attempts/${part.id}/submit`, 200, {
  ...submit, headers: { "Idempotency-Key": randomUUID() },
})).json();
assert.equal(partResult.correctCount, 1);
assert.equal(partResult.totalCount, 10);
assert.ok(!("listeningBand" in partResult));
console.log("IELTS Listening: 4 audio tracks, four question types, resume, transcripts, 30/40 → band 7.0, and Part 4 practice passed.");
