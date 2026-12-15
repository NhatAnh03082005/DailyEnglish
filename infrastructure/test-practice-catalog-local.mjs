import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const sections = JSON.parse(await readFile(new URL("../backend/DailyEnglish.Api/Catalog/Media/Listening/ielts-samples.json", import.meta.url)));

async function request(path, status, { cookie, body, headers, method = body ? "POST" : "GET" } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method,
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  const result = response.headers.get("content-type")?.includes("json") ? await response.json() : null;
  assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(result)}`);
  return { response, result };
}

async function register() {
  const { response } = await request("/auth/register", 201, {
    body: { email: `catalog-${randomUUID()}@example.test`, displayName: "Kiểm thử B6.3", password: randomUUID() },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([register(), register()]);
const list = async (filter, owner = cookie) => (await request("/practice-tests?" + new URLSearchParams(filter), 200, { cookie: owner })).result;
const start = async (test, targetCorrect = 1) => (await request("/attempts", 201, {
  cookie, body: { testId: test.id, targetCorrect, mode: "practice", selection: test.selection },
})).result;
const bookmark = (test, saved, status = 204, options = {}) =>
  request(`/practice-tests/${test.id}/bookmark`, status, { cookie, method: "PUT", body: { saved }, ...options });
const path = attempt => `/attempts/${attempt.id}`;
const submit = async attempt => (await request(path(attempt) + "/submit", 200, {
  cookie, method: "POST", headers: { "Idempotency-Key": randomUUID() },
})).result;
const review = async attempt => (await request(path(attempt) + "/review", 200, { cookie })).result;
const save = async (attempt, index, answer, revision = 0, status = 200) => (await request(path(attempt) + "/answers", status, {
  cookie, body: { questionId: attempt.questions[index].id, answer, baseRevision: revision, clientMutationId: randomUUID() },
})).result;
const retry = async (attempt, body, status = 201, owner = cookie) =>
  (await request(path(attempt) + "/retry-mistakes", status, { cookie: owner, body })).result;

const toeic = { exam: "toeic", part: "5" };
await request("/practice-tests?exam=toeic&part=5&status=unknown", 400, { cookie });
const [test] = await list({ ...toeic, q: "OFFICE OPERATIONS", collection: "dailyenglish", status: "new" });
assert.equal(test.bookmarked, false);
assert.equal((await list({ ...toeic, q: "Không có đề này" })).length, 0);
assert.equal((await list({ ...toeic, q: "Office Operations", collection: "wikibooks" })).length, 0);
const fullQuery = { exam: "toeic", scope: "full" };
assert.equal((await list({ ...fullQuery, q: "de mau DAILYENGLISH" })).length, 1);
assert.equal((await list({ ...fullQuery, q: "missing set" })).length, 0);

await bookmark(test, true, 401, { cookie: null });
await bookmark(test, true, 403, { headers: { Origin: "http://localhost:1" } });
await bookmark({ id: randomUUID() }, true, 404);
await Promise.all([bookmark(test, true), bookmark(test, true)]);
const listedTest = async owner => (await list({ ...toeic, q: test.title }, owner)).find(item => item.id === test.id);
assert.equal((await listedTest(cookie)).bookmarked, true);
assert.equal((await listedTest(other)).bookmarked, false);

const fixture = (await list({ ...toeic, collection: "etl-fixture" }))[0];
if (process.argv.includes("--with-etl")) assert.ok(fixture, "publish the ETL fixture before testing collection sorting");
if (fixture) {
  assert.equal(fixture.collection, "etl-fixture");
  const newest = (await list({ ...toeic, sort: "newest" })).map(item => item.id);
  assert.ok(newest.indexOf(fixture.id) < newest.indexOf(test.id));
  const byTitle = (await list({ ...toeic, sort: "title" })).map(item => item.title);
  assert.deepEqual(byTitle, [...byTitle].sort((a, b) => a.localeCompare(b, "vi")));
  assert.equal((await list({ ...toeic, sort: "saved" }))[0].id, test.id);
  await bookmark(fixture, true);
  assert.equal((await list({ ...toeic, sort: "saved" }))[0].id, fixture.id);
  await bookmark(fixture, false);
}
await bookmark(test, false);
await bookmark(test, false);
assert.equal((await listedTest(cookie)).bookmarked, false);

const readingSample = { exam: "toeic", part: "6", collection: "dailyenglish" };
const [reading] = await list(readingSample);
const source = await start(reading);
await request(path(source) + "/review", 401);
await request(path(source) + "/review", 404, { cookie: other });
await request(path(source) + "/review", 409, { cookie });
const setup = { targetCorrect: 2, timeLimitMinutes: 10 };
assert.equal((await retry(source, setup, 409)).code, "attempt_in_progress");
assert.ok((await list({ ...readingSample, status: "in_progress" })).some(x => x.activeAttemptId === source.id));
const saved = await save(source, 0, "B");
await save(source, 1, "A", saved.serverRevision);
const submitted = await submit(source);
assert.equal(submitted.correctCount, 1);
const details = await review(source);
assert.equal(details.questions.length, 4);
assert.equal(details.mistakeCount, 3);
assert.ok(details.questions[0].isCorrect && details.questions[0].explanation && details.questions[0].options.length === 4);
assert.equal(details.questions[1].selectedAnswer, "A");
assert.equal(details.questions[2].selectedAnswer, null);
await retry(source, setup, 404, other);
assert.equal((await retry(source, { ...setup, targetCorrect: 4 }, 400)).code, "invalid_target");
const [redo, duplicate] = await Promise.all([retry(source, setup), retry(source, setup)]);
assert.equal(duplicate.id, redo.id);
assert.equal(redo.sourceAttemptId, source.id);
assert.equal(redo.mode, "practice");
assert.equal(Date.parse(redo.expiresAt) - Date.parse(redo.startedAt), 600000);
assert.equal((await review(source)).activeRetryId, redo.id);
assert.deepEqual(redo.questions.map(x => x.id), source.questions.slice(1).map(x => x.id));
assert.deepEqual(redo.questions[0].passage, source.questions[0].passage);
assert.deepEqual(redo.answers, []);
assert.equal((await list({ ...readingSample, status: "completed" }))[0].latestAttemptId, source.id);
await request(path(redo) + "/answers", 400, { cookie, body: {
  questionId: source.questions[0].id, answer: "B", clientMutationId: randomUUID(), baseRevision: 0,
} });
const { serverRevision } = await save(redo, 0, "D");
await save(redo, 1, "A", serverRevision);
const reopened = (await request(path(redo), 200, { cookie })).result;
assert.deepEqual(reopened.questions, redo.questions);
assert.equal(reopened.answers.length, 2);
const result = await submit(redo);
assert.equal(result.correctCount, 2);
assert.equal(result.totalCount, 3);
assert.equal(result.awardedXp, 0);
assert.equal(result.targetMet, true);
assert.deepEqual((await request(path(source) + "/result", 200, { cookie })).result, submitted);
assert.equal((await list({ ...readingSample, status: "completed" }))[0].latestAttemptId, source.id);
const { result: history } = await request("/progress/activities?kind=attempt", 200, { cookie });
assert.match(history.items.find(x => x.id === result.attemptId).title, /^Luyện lại câu sai/);
assert.ok(history.items.some(x => x.id === source.id));

const [audioTest] = await list({ exam: "ielts", skill: "listening", part: "1", collection: "dailyenglish" });
const audioSource = await start(audioTest);
await save(audioSource, 0, sections[0].questions[0].accepted[0]);
await submit(audioSource);
const audioRetry = await retry(audioSource, { targetCorrect: 1, timeLimitMinutes: null });
assert.deepEqual(audioRetry.questions.map(x => x.id), audioSource.questions.slice(1).map(x => x.id));
const media = `${path(audioRetry)}/media/${audioRetry.questions[0].listening.id}/audio`;
const { response: audio } = await request(media, 206, { cookie, headers: { Range: "bytes=0-63" } });
assert.equal((await audio.arrayBuffer()).byteLength, 64);
await request(media, 404, { cookie: other });
await request(path(audioRetry) + "/review", 409, { cookie });
const [perfectSample] = await list({ exam: "toeic", part: "1", collection: "dailyenglish" });
const perfect = await start(perfectSample);
await save(perfect, 0, "B");
await submit(perfect);
assert.equal((await retry(perfect, setup, 409)).code, "no_mistakes");
console.log("B6.3 passed: catalog filters, bookmark ownership and persistence, all answers after submission, separate retries, media and progress.");
