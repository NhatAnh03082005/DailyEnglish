import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const backend = `${origin}/api/backend`;
const password = randomUUID();

async function request(path, status, { cookie, body, key, post } = {}) {
  const headers = new Headers({ Origin: origin });
  if (cookie) headers.set("Cookie", cookie);
  if (body) headers.set("Content-Type", "application/json");
  if (key) headers.set("Idempotency-Key", key);
  const response = await fetch(backend + path, {
    method: body || post ? "POST" : "GET", headers, body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, path);
  return response;
}

async function learner() {
  const response = await request("/auth/register", 201, {
    body: { email: `b2-${randomUUID()}@example.test`, displayName: "Kiểm thử Part 5", password },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

await request("/practice-tests?exam=toeic&part=5", 401);
const cookie = await learner();
const other = await learner();
const catalog = () => request("/practice-tests?exam=toeic&part=5", 200, { cookie }).then(r => r.json())
  .then(tests => tests.filter(test => test.title === "TOEIC Part 5 · Office Operations"));
const [test] = await catalog();
assert.equal(test.status, "new");
assert.equal(test.questionCount, 5);
const setup = { testId: test.id, targetCorrect: 1, mode: "practice", timeLimitMinutes: null };
await request("/attempts", 400, { cookie, body: { ...setup, targetCorrect: 6 } });
const created = await Promise.all([1, 2].map(() => request("/attempts", 201, { cookie, body: setup }).then(r => r.json())));
const [attempt] = created;
assert.equal(created[1].id, attempt.id);
assert.equal(attempt.targetCorrect, 1);
assert.equal(attempt.expiresAt, null);
const base = `/attempts/${attempt.id}`;
const [first, second] = attempt.questions;
for (const question of attempt.questions) {
  assert.deepEqual(Object.keys(question).sort(), ["id", "options", "order", "prompt"]);
}
await request(base, 404, { cookie: other });
await request(base + "/mistakes", 409, { cookie });
await request(base + "/result", 409, { cookie });
assert.equal((await catalog())[0].activeAttemptId, attempt.id);

function mutation(questionId, answer, baseRevision = 0) {
  return { questionId, answer, baseRevision, clientMutationId: randomUUID() };
}
function save(body, status = 200) {
  return request(base + "/answers", status, { cookie, body }).then(r => r.json());
}
await save(mutation(randomUUID(), "A"), 400);
const a = mutation(first.id, "A");
const b = mutation(second.id, "B");
const receipts = await Promise.all([save(a), save(b)]);
assert.deepEqual(receipts.map(r => r.serverRevision).sort(), [1, 2]);
assert.deepEqual(await save(a), receipts[0]);
assert.equal((await save({ ...a, answer: "D" }, 409)).code, "mutation_key_reused");
const same = await save(mutation(first.id, "A"));
assert.equal(same.serverRevision, 2);
const conflict = await save(mutation(first.id, "C"), 409);
assert.equal(conflict.code, "answer_conflict");
assert.deepEqual(conflict.serverAnswer, { questionId: first.id, answer: "A" });
await save(mutation(first.id, "C", conflict.serverRevision));
const snapshot = await request(base, 200, { cookie }).then(r => r.json());
assert.equal(snapshot.revision, 3);
assert.equal(snapshot.answers.find(x => x.questionId === first.id).answer, "C");
await request(base + "/submit", 400, { cookie, post: true });
const key = randomUUID();
const submit = (submission) => request(base + "/submit", 200, { cookie, key: submission, post: true });
await (await submit(key)).body.cancel(); // Simulate a client that loses the successful response.
const verified = await request(base + "/result", 200, { cookie }).then(r => r.json());
const repeated = await Promise.all([key, randomUUID()].map(k => submit(k).then(r => r.json())));
for (const result of repeated) assert.deepEqual(result, verified);
assert.equal(verified.totalCount, 5);
assert.equal(verified.correctCount, 1);
assert.equal(verified.targetMet, verified.correctCount >= 1);
assert.equal(verified.awardedXp, 0);
assert.equal(verified.xpEligibility, "insufficient-answers");
assert.equal((await save(mutation(first.id, "A", 3), 409)).code, "attempt_locked");
const mistakes = await request(base + "/mistakes", 200, { cookie }).then(r => r.json());
assert.equal(mistakes.length, verified.totalCount - verified.correctCount);
assert.ok(mistakes.some(x => x.selectedAnswer === null));
assert.equal((await catalog())[0].latestCorrect, verified.correctCount);
assert.equal((await catalog())[0].latestAttemptId, attempt.id);

const retry = await request("/attempts", 201, { cookie, body: { ...setup, mode: "simulation" } }).then(r => r.json());
assert.equal(Date.parse(retry.expiresAt) - Date.parse(retry.startedAt), test.suggestedMinutes * 60_000);
await request(`/attempts/${retry.id}/answers`, 200, { cookie, body: mutation(first.id, "A") });
const secondResult = await request(`/attempts/${retry.id}/submit`, 200, { cookie, key: randomUUID(), post: true }).then(r => r.json());
assert.equal(secondResult.awardedXp, 0);

if (process.argv.includes("--docker-expiry")) {
  const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
  const compose = ["compose", ...(project ? ["-p", project] : [])];
  const listen = execFileSync("docker", [...compose, "port", "web", "3000"], { encoding: "utf8" }).trim();
  assert.equal(listen, `127.0.0.1:${new URL(origin).port}`);
  assert.equal(new URL(origin).hostname, "localhost");
  const expiring = await request("/attempts", 201, { cookie, body: { ...setup, mode: "simulation" } }).then(r => r.json());
  assert.match(expiring.id, /^[0-9a-f-]{36}$/i);
  const adjusted = execFileSync("docker", [...compose, "exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
    "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", `UPDATE practice_attempts SET "ExpiresAt" = clock_timestamp()
    WHERE "Id" = '${expiring.id}' AND "SubmittedAt" IS NULL RETURNING 1;`], { encoding: "utf8" });
  assert.equal(adjusted.trim(), "1");
  assert.equal((await catalog())[0].latestAttemptId, expiring.id);
  const rejected = await request(`/attempts/${expiring.id}/answers`, 409, { cookie, body: mutation(first.id, "A") }).then(r => r.json());
  assert.equal(rejected.code, "attempt_expired");
  const expired = await request(`/attempts/${expiring.id}/result`, 200, { cookie }).then(r => r.json());
  assert.equal(expired.correctCount, 0);
  assert.equal(expired.awardedXp, 0);
}
for (const activeCookie of [cookie, other]) await request("/auth/logout", 204, { cookie: activeCookie, post: true });
console.log(`Part 5 passed: catalog, ownership, target, concurrent saves, conflicts, submission retries, mistakes, XP${process.argv.includes("--docker-expiry") ? ", expiry" : ""}.`);
