import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const media = new URL("../backend/DailyEnglish.Api/Catalog/Media/", import.meta.url);
const fixture = async path => JSON.parse(await readFile(new URL(path, media), "utf8"));
const [toeicListening, toeicReading, ieltsListening, ieltsReading] = await Promise.all([
  fixture("Listening/toeic-full-listening.json"), fixture("toeic-full-reading.json"),
  fixture("Listening/ielts-samples.json"), fixture("IeltsReading/samples.json"),
]);
const correctAnswers = groups => groups.flatMap(group => group.questions.map(question => question.correct ?? question.accepted[0]));

async function request(path, status, { cookie, body, key, method = body || key ? "POST" : "GET" } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method,
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }),
      ...(key && { "Idempotency-Key": key }) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  const result = await response.json();
  assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(result)}`);
  return { result, response };
}

async function register() {
  const { response } = await request("/auth/register", 201, {
    body: { email: `scoring-${randomUUID()}@example.test`, displayName: "Kiểm thử B6.2", password: randomUUID() },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([register(), register()]);
async function catalog(filter) {
  const { result } = await request("/practice-tests?" + new URLSearchParams(filter), 200, { cookie });
  return result[0];
}
async function create(test, target, status = 201, learner = cookie, extra = {}) {
  const { result } = await request("/attempts", status, { cookie: learner, body: {
    testId: test.id, mode: "simulation", selection: test.selection, target, ...extra,
  } });
  return result;
}
async function complete(test, value, answerKey, learner = cookie) {
  const target = { kind: test.targetOptions.kind, value };
  const attempt = await create(test, target, 201, learner);
  assert.deepEqual(attempt.target, target);
  assert.equal(attempt.targetCorrect, null);
  assert.ok(attempt.scoring.version.endsWith("-v1"));
  assert.match(attempt.scoring.sourceUrl, /^https:/);
  const resumed = await create(test, { ...target, value: test.targetOptions.maximum }, 201, learner);
  assert.equal(resumed.id, attempt.id);
  assert.deepEqual(resumed.target, target);
  assert.deepEqual(resumed.scoring, attempt.scoring);

  const path = `/attempts/${attempt.id}`;
  let revision = 0;
  for (const [index, answer] of answerKey.entries()) {
    if (!answer) continue;
    const { result } = await request(path + "/answers", 200, { cookie: learner, body: {
      questionId: attempt.questions[index].id, answer, baseRevision: revision, clientMutationId: randomUUID(),
    } });
    revision = result.serverRevision;
  }
  const submitted = { cookie: learner, key: randomUUID() };
  const { result } = await request(path + "/submit", 200, submitted);
  assert.deepEqual((await request(path + "/submit", 200, submitted)).result, result);
  assert.deepEqual((await request(path + "/result", 200, { cookie: learner })).result, result);
  assert.deepEqual(result.target, target);
  assert.deepEqual(result.scoring, attempt.scoring);
  return result;
}

const full = await catalog({ exam: "toeic", scope: "full" });
const listening = await catalog({ exam: "toeic", scope: "skill", skill: "listening" });
const reading = await catalog({ exam: "toeic", scope: "skill", skill: "reading" });
const part = await catalog({ exam: "toeic", part: "5" });
assert.deepEqual(full.targetOptions, { kind: "toeic-total", minimum: 10, maximum: 990, step: 5, suggested: 700 });
assert.equal(listening.targetOptions.kind, "toeic-listening");
assert.equal(reading.targetOptions.kind, "toeic-reading");
assert.equal(part.targetOptions, undefined);
for (const invalid of [{ kind: "toeic-total", value: 771 }, { kind: "toeic-total", value: 995 }, { kind: "toeic-reading", value: 350 }]) {
  assert.equal((await create(full, invalid, 400)).code, "invalid_target");
}
assert.equal((await create(part, { kind: "toeic-total", value: 700 }, 400)).code, "invalid_target");
assert.equal((await create(full, { kind: "toeic-total", value: 700 }, 400, cookie, { targetCorrect: 1 })).code, "invalid_target");
assert.equal((await create(full, undefined, 400)).code, "invalid_target");

const allListening = correctAnswers(toeicListening);
const allReading = correctAnswers(toeicReading);
const [overallScore, listeningScore, readingScore, minimumScore] = await Promise.all([
  complete(full, 775, [...allListening.slice(0, 90), ...Array(10), ...allReading.slice(0, 80)]),
  complete(listening, 495, allListening),
  complete(reading, 235, allReading.slice(0, 60)),
  complete(full, 10, [], other),
]);
assert.deepEqual(overallScore.listening, { correctCount: 90, totalCount: 100, score: 425 });
assert.deepEqual(overallScore.reading, { correctCount: 80, totalCount: 100, score: 350 });
assert.equal(overallScore.toeicTotalScore, 775);
assert.equal(overallScore.targetMet, true);
assert.equal(listeningScore.listening.score, 495);
assert.equal(listeningScore.targetMet, true);
assert.equal(listeningScore.reading, undefined);
assert.equal(listeningScore.toeicTotalScore, undefined);
assert.equal(readingScore.reading.score, 230);
assert.equal(readingScore.targetMet, false);
assert.equal(minimumScore.toeicTotalScore, 10);
assert.equal(minimumScore.targetMet, false);
assert.equal(minimumScore.awardedXp, 0);
await request(`/attempts/${overallScore.attemptId}/result`, 404, { cookie: other });

const ieltsTests = [
  { filter: { exam: "ielts", skill: "reading", track: "academic" }, answers: correctAnswers(ieltsReading.find(test => test.track === "academic").sections),
    correct: 27, value: 6.5, bandKey: "readingBand", expected: 6.5, met: true },
  { filter: { exam: "ielts", skill: "reading", track: "general" }, answers: correctAnswers(ieltsReading.find(test => test.track === "general").sections),
    correct: 30, value: 6.5, bandKey: "readingBand", expected: 6, met: false },
  { filter: { exam: "ielts", skill: "listening" }, answers: correctAnswers(ieltsListening),
    correct: 30, value: 7, bandKey: "listeningBand", expected: 7, met: true },
];
await Promise.all(ieltsTests.map(async ({ filter, answers, correct, value, bandKey, expected, met }) => {
  const test = await catalog(filter);
  assert.equal(test.targetOptions.kind, "ielts-band");
  assert.equal((await create(test, { kind: "ielts-band", value: 6.3 }, 400)).code, "invalid_target");
  const result = await complete(test, value, answers.slice(0, correct));
  assert.equal(result[bandKey], expected);
  assert.equal(result.targetMet, met);
  assert.equal(result.awardedXp, result.rewards.reduce((sum, reward) => sum + reward.xp, 0));
}));

const short = await catalog({ exam: "ielts", skill: "listening", scope: "mini", questionCount: "10" });
assert.equal(short.targetOptions, undefined);
assert.equal((await create(short, { kind: "ielts-band", value: 6.5 }, 400)).code, "invalid_target");
const raw = await create(short, undefined, 201, cookie, { targetCorrect: 5 });
assert.equal(raw.targetCorrect, 5);
assert.equal(raw.scoring, undefined);
console.log("B6.2 passed: TOEIC total and skill estimates, IELTS three band tables, target locking and validation, results and legacy raw targets.");
