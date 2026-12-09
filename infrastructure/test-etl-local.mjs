import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const api = process.env.DAILYENGLISH_TEST_API_ORIGIN ?? "http://localhost:5000";
const endpoint = "/admin/etl/jobs";
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
const docker = (...args) => execFileSync("docker", ["compose", ...(project ? ["-p", project] : []), ...args], { encoding: "utf8" });
async function call(path, status, { cookie, body, method, requestOrigin = origin } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { Connection: "close", Origin: requestOrigin, ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, path);
  return response;
}
async function login(account) {
  const response = await call("/auth/login", 200, { body: {
    email: account + "@dailyenglish.local",
    password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only",
  } });
  return response.headers.get("set-cookie").split(";")[0];
}
const admin = await login("admin");
const learner = process.argv.some(argument => ["--publish", "--wikibooks"].includes(argument)) ?
  (await call("/auth/register", 201, { body: { email: `etl-${crypto.randomUUID()}@example.test`,
    displayName: "Kiểm thử xuất bản ETL", password: crypto.randomUUID() } })).headers.get("set-cookie").split(";")[0] :
  await login("learner-a");
const good = { fixture: "office-sentences" };
const adminPage = await fetch(origin + "/admin/etl", { headers: { Cookie: admin } });
assert.equal(adminPage.status, 200);
assert.match(await adminPage.text(), /Chạy import mẫu/);
await call(endpoint, 401);
await call(endpoint, 403, { cookie: learner, body: good });
await call(endpoint, 403, { cookie: admin, body: good, requestOrigin: "http://localhost:3010" });
await call(endpoint, 400, { cookie: admin, body: { fixture: "unknown" } });
assert.equal((await fetch(api + "/api/internal/etl/claim", { method: "POST" })).status, 401);
const before = await (await call("/practice-tests?exam=toeic&part=5", 200, { cookie: learner })).json();
async function run(fixture, final) {
  const { id } = await (await call(endpoint, 201, { cookie: admin, body: { fixture } })).json();
  for (let i = 0; i < 120; i++) {
    const detail = await (await call(endpoint + "/" + id, 200, { cookie: admin })).json();
    if (detail.status === final) return detail;
    assert.ok(["queued", "running"].includes(detail.status), JSON.stringify(detail));
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  assert.fail("Fixture did not finish: " + fixture);
}
const first = await run(good.fixture, "staged");
const repeat = await run(good.fixture, "staged");
assert.equal(first.contentHash, repeat.contentHash);
assert.deepEqual(first.draft, repeat.draft);
assert.equal(first.draft.questions.length, 2);
assert.equal(first.draft.questions[1].options[first.draft.questions[1].correctIndex], "at");
const bad = await run("invalid-sentences", "failed");
assert.equal(bad.draft, null);
assert.match(bad.error, /Fixture is invalid/);
const after = await (await call("/practice-tests?exam=toeic&part=5", 200, { cookie: learner })).json();
assert.deepEqual(after, before);
if (process.argv.includes("--publish")) {
  const title = "Fixture · Office Sentences";
  assert.ok(!before.some(test => test.title === title), "Use a fresh verification database for --publish");
  const decide = (id, action, status, body, cookie = admin) =>
    call(`${endpoint}/${id}/${action}`, status, { cookie, body, method: "POST" });
  const catalog = () => call("/practice-tests?exam=toeic&part=5", 200, { cookie: learner }).then(r => r.json());
  await decide(first.id, "publish", 409);
  await decide(first.id, "approve", 403, undefined, learner);
  await decide(repeat.id, "reject", 400, { reason: " " });
  await decide(repeat.id, "reject", 204, { reason: "Bản trùng trong kiểm thử" });
  await decide(repeat.id, "approve", 409);
  await decide(repeat.id, "publish", 409);
  assert.deepEqual(await catalog(), before);
  await decide(first.id, "approve", 204);
  assert.deepEqual(await catalog(), before);
  const published = await (await decide(first.id, "publish", 200)).json();
  assert.equal(published.versionNumber, 1);
  assert.deepEqual(await (await decide(first.id, "publish", 200)).json(), published);
  assert.equal((await catalog()).find(test => test.id === published.testId).questionCount, 2);
  const attempt = () => call("/attempts", 201, {
    cookie: learner, body: { testId: published.testId, targetCorrect: 1, mode: "practice" },
  }).then(r => r.json());
  const old = await attempt();
  assert.equal(old.questions.length, 2);

  const revision = await run("office-sentences-revised", "staged");
  const duplicate = await run("office-sentences-revised", "staged");
  await Promise.all([revision, duplicate].map(job => decide(job.id, "approve", 204)));
  const [next, retry] = await Promise.all([revision, duplicate].map(async job => (await decide(job.id, "publish", 200)).json()));
  assert.deepEqual(next, retry);
  assert.equal(next.versionNumber, 2);
  assert.equal(next.testId, published.testId);
  assert.notEqual(next.versionId, published.versionId);
  const updated = (await catalog()).filter(test => test.id === published.testId);
  assert.equal(updated.length, 1);
  assert.equal(updated[0].questionCount, 3);
  assert.equal(updated[0].activeAttemptId, old.id);
  const oldPath = "/attempts/" + old.id;
  const snapshot = await (await call(oldPath, 200, { cookie: learner })).json();
  assert.deepEqual(snapshot.questions, old.questions);
  assert.equal((await attempt()).id, old.id);
  await call(oldPath + "/answers", 200, { cookie: learner, body: {
    questionId: old.questions[0].id, answer: "A", baseRevision: 0, clientMutationId: crypto.randomUUID(),
  } });
  const grade = await fetch(origin + "/api/backend" + oldPath + "/submit", { method: "POST", headers: {
    Origin: origin, Cookie: learner, "Idempotency-Key": crypto.randomUUID(),
  } });
  assert.equal(grade.status, 200);
  const result = await grade.json();
  assert.equal(result.correctCount, 1);
  assert.equal(result.totalCount, 2);
  const fresh = await attempt();
  assert.equal(fresh.questions.length, 3);
  assert.notEqual(fresh.questions[0].id, old.questions[0].id);
  await call("/attempts/" + fresh.id + "/answers", 400, { cookie: learner, body: {
    questionId: old.questions[0].id, answer: "A", baseRevision: 0, clientMutationId: crypto.randomUUID(),
  } });
  console.log("B4.2: approval, rejection, duplicate publication, visible v2 and immutable v1 attempts verified.");
}
if (process.argv.includes("--wikibooks")) {
  assert.equal(origin, "http://localhost:3000");
  const title = "Wikibooks · Prepositions";
  const source = "wikibooks-b2-prepositions";
  const initial = before.find(test => test.title === title);
  assert.match(await (await fetch(origin + "/admin/etl", { headers: { Cookie: admin } })).text(), /Wikibooks/);
  await call(endpoint, 403, { cookie: learner, body: { fixture: source } });
  const catalog = () => call("/practice-tests?exam=toeic&part=5", 200, { cookie: learner }).then(r => r.json());
  const decide = (job, action, status, body) =>
    call(`${endpoint}/${job.id}/${action}`, status, { cookie: admin, body, method: "POST" });
  const staged = await run(source, "staged");
  assert.equal(staged.draft.title, title);
  assert.equal(staged.draft.questions.length, 7);
  assert.equal(staged.source.license, "CC BY-SA 4.0");
  const snapshot = staged.sourceSnapshot;
  assert.match(snapshot.sha256, /^[0-9a-f]{64}$/);
  assert.equal(snapshot.objectKey, `wikibooks/b2-prepositions/${snapshot.sha256}.json`);
  const raw = docker("exec", "-T", "etl", "python", "-c", [
    "import os, sys",
    "from dailyenglish_etl.storage import s3_client",
    "sys.stdout.buffer.write(s3_client().get_object(Bucket=os.environ['ETL_S3_BUCKET'], Key=sys.argv[1])['Body'].read())",
  ].join("\n"), snapshot.objectKey);
  assert.equal(Buffer.byteLength(raw), snapshot.size);
  assert.equal(createHash("sha256").update(raw).digest("hex"), snapshot.sha256);
  assert.equal(JSON.parse(raw).query.pages[0].revisions[0].revid, 4682103);
  assert.equal((await catalog()).find(test => test.title === title)?.id, initial?.id);
  await decide(staged, "publish", 409);
  await decide(staged, "approve", 204);
  assert.equal((await catalog()).find(test => test.title === title)?.id, initial?.id);
  const publication = await (await decide(staged, "publish", 200)).json();
  const published = (await catalog()).filter(test => test.title === title);
  assert.equal(published.length, 1);
  assert.equal(published[0].id, publication.testId);
  assert.equal(published[0].questionCount, 7);
  assert.deepEqual(published[0].source, staged.source);
  const attempt = await (await call("/attempts", 201, { cookie: learner,
    body: { testId: publication.testId, targetCorrect: 1, mode: "practice" },
  })).json();
  assert.deepEqual(attempt.test.source, staged.source);
  assert.deepEqual(attempt.questions.map(q => q.prompt), staged.draft.questions.map(q => q.prompt));
  for (const [index, item] of staged.draft.questions.entries()) {
    await call(`/attempts/${attempt.id}/answers`, 200, { cookie: learner, body: {
      questionId: attempt.questions[index].id, answer: "ABCD"[item.correctIndex],
      baseRevision: index, clientMutationId: crypto.randomUUID(),
    } });
  }
  const resultResponse = await fetch(origin + "/api/backend/attempts/" + attempt.id + "/submit", {
    method: "POST", headers: { Origin: origin, Cookie: learner, "Idempotency-Key": crypto.randomUUID() },
  });
  assert.equal(resultResponse.status, 200);
  assert.equal((await resultResponse.json()).correctCount, 7);
  const repeatSource = await run(source, "staged");
  assert.equal(repeatSource.contentHash, staged.contentHash);
  await decide(repeatSource, "approve", 204);
  assert.deepEqual(await (await decide(repeatSource, "publish", 200)).json(), publication);
  console.log(`B4.3: checked raw S3 snapshot, review, publication and score 7/7. Job ${staged.id}, test ${publication.testId}, version ${publication.versionNumber}.`);
}
if (process.argv.includes("--docker-lease")) {
  const expectedPort = (service, port) => "http://localhost:" + docker("port", service, port).trim().split(":").at(-1);
  assert.equal(origin, expectedPort("web", "3000"));
  assert.equal(api, expectedPort("api", "8080"));
  const headers = { "Content-Type": "application/json",
    "X-Etl-Worker-Key": process.env.DAILYENGLISH_ETL_WORKER_KEY ?? "dailyenglish-local-fixture-worker" };
  const worker = (action, body) => fetch(api + "/api/internal/etl/" + action, {
    method: "POST", headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  docker("stop", "etl");
  try {
    const { id } = await (await call(endpoint, 201, { cookie: admin, body: good })).json();
    const claimed = await (await worker("claim")).json();
    assert.equal(claimed.id, id);
    assert.match(id, /^[0-9a-f-]{36}$/i);
    const changed = docker("exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
      "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c",
      `UPDATE etl_jobs SET "LeaseUntil" = now() - interval '1 second' WHERE "Id" = '${id}' RETURNING 1;`);
    assert.equal(changed.trim(), "1");
    const reclaimed = await (await worker("claim")).json();
    assert.equal(reclaimed.id, id);
    assert.notEqual(reclaimed.leaseToken, claimed.leaseToken);
    assert.equal((await worker(id + "/complete", { leaseToken: claimed.leaseToken, draft: first.draft })).status, 409);
    const result = { leaseToken: reclaimed.leaseToken, draft: first.draft };
    assert.equal((await worker(id + "/complete", result)).status, 204);
    assert.equal((await worker(id + "/complete", result)).status, 204);
    const detail = await (await call(endpoint + "/" + id, 200, { cookie: admin })).json();
    assert.equal(detail.attempts, 2);
    assert.equal(detail.contentHash, first.contentHash);
    console.log("B4.1: expired lease reclaimed, old token rejected and repeated completion accepted.");
  } finally {
    docker("start", "etl");
  }
}
for (const cookie of [learner, admin]) await call("/auth/logout", 204, { cookie, method: "POST" });
console.log("B4.1: access, valid/invalid fixtures, stable staging hash and published catalog verified.");
