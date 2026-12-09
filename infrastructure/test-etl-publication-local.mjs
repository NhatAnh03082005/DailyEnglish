import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const jobs = "/admin/etl/jobs";

async function request(path, expected, { cookie, method, body, headers } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }),
      ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(response.status, expected, () => path);
  return response;
}

const json = (path, status, options) => request(path, status, options).then(response => response.json());
async function session(path, body) {
  const response = await request(`/auth/${path}`, path === "login" ? 200 : 201, { body });
  return response.headers.get("set-cookie").split(";")[0];
}
const register = () => session("register", {
  email: `b73-${randomUUID()}@example.test`, displayName: "Kiểm thử xuất bản ETL", password: randomUUID(),
});
const [admin, learner, other] = await Promise.all([
  session("login", { email: "admin@dailyenglish.local", password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only" }),
  register(), register(),
]);

const detail = id => json(`${jobs}/${id}`, 200, { cookie: admin });
const action = (id, name, status, body, cookie = admin) =>
  request(`${jobs}/${id}/${name}`, status, { cookie, method: "POST", body });
const publish = id => action(id, "publish", 200).then(response => response.json()).then(result => result.tests);
const catalog = (query, cookie = learner) => json(`/practice-tests?${query}`, 200, { cookie });
const toeic = (cookie = learner) => catalog("exam=toeic&part=1&collection=etl-fixture", cookie);
const find = (items, id) => items.find(item => item.sourceTestId === id);
const createAttempt = (test, cookie = learner) =>
  json("/attempts", 201, { cookie, body: { testId: test.testId ?? test.id, targetCorrect: 1, mode: "practice",
    ...(test.selection && { selection: test.selection }) } });
const mediaPath = (attempt, kind) => `/attempts/${attempt.id}/media/${attempt.questions[0].listening.id}/${kind}`;
const sha = async response => createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
const answer = (attempt, value, cookie = learner) => request(`/attempts/${attempt.id}/answers`, 200, { cookie, body: {
  questionId: attempt.questions[0].id, baseRevision: 0, clientMutationId: randomUUID(), answer: value,
} });
const submit = (attempt, cookie = learner) => json(`/attempts/${attempt.id}/submit`, 200, {
  cookie, method: "POST", headers: { "Idempotency-Key": randomUUID() },
});

async function stage(fixture) {
  const { id } = await json(jobs, 201, { cookie: admin, body: { fixture } });
  for (let i = 0; i < 100; i++) {
    const job = await detail(id);
    if (job.status === "staged") return job;
    assert.ok(["running", "queued"].includes(job.status), JSON.stringify(job));
    await delay(400);
  }
  assert.fail(`ETL job ${id} did not enter staging`);
}

assert.equal((await toeic()).length, 0, "Run the publication test on a fresh verification database");
const source = "study4-sample-collection";
const base = await stage(source);
assert.ok(base.publicationItems.every(test => test.status === "new"));
const preview = (job, id) => `${jobs}/${job.id}/media/${id}`;
const oldAudio = base.draft.assets.find(asset => asset.id === "packing-audio");
const oldImage = base.draft.assets.find(asset => asset.id === "packing-image");
await request(preview(base, oldAudio.id), 401);
await request(preview(base, oldAudio.id), 403, { cookie: learner });
await request(preview(base, "workshop-audio"), 404, { cookie: admin });
const ranged = await request(preview(base, oldAudio.id), 206, { cookie: admin, headers: { Range: "bytes=0-31" } });
assert.equal(ranged.headers.get("content-range"), `bytes 0-31/${oldAudio.size}`);
assert.equal(ranged.headers.get("content-type"), "audio/mpeg");
const photo = await request(preview(base, oldImage.id), 200, { cookie: admin });
assert.equal(photo.headers.get("content-type"), "image/png");
assert.equal(await sha(photo), oldImage.sha256);

const rejected = await stage(source);
await action(base.id, "publish", 409);
await action(base.id, "approve", 403, undefined, learner);
await action(rejected.id, "reject", 400, { reason: " " });
await action(rejected.id, "reject", 204, { reason: "Kiểm thử từ chối bản nháp trùng." });
assert.equal((await detail(rejected.id)).rejectionReason, "Kiểm thử từ chối bản nháp trùng.");
await action(rejected.id, "publish", 409);
await action(base.id, "approve", 204);
assert.deepEqual(await toeic(), []);
const v1 = await publish(base.id);
assert.equal(v1.length, 3);
assert.ok(v1.every(test => test.versionNumber === 1 && test.status === "published"));
assert.deepEqual(await publish(base.id), v1);
assert.equal((await detail(base.id)).stagedTests.find(test => test.sourceTestId === "packing-supplies").publishedVersionId,
  find(v1, "packing-supplies").versionId);
const packing = find(v1, "packing-supplies");
assert.deepEqual((await toeic()).map(test => test.id), [packing.testId]);
const old = await createAttempt(packing);
assert.equal(old.test.title, "Packing Supplies");
assert.equal(await sha(await request(mediaPath(old, "audio"), 200, { cookie: learner })), oldAudio.sha256);
await request(mediaPath(old, "audio"), 404, { cookie: other });
await answer(old, "B");
await request(`/attempts/${old.id}/transcripts`, 409, { cookie: learner });

const revisionFixture = "study4-sample-collection-revised";
const revision = await stage(revisionFixture);
const duplicateRevision = await stage(revisionFixture);
assert.equal(find(revision.publicationItems, "packing-supplies").status, "update");
assert.ok(revision.publicationItems.filter(test => test.sourceTestId !== "packing-supplies").every(test => test.status === "duplicate"));
await Promise.all([revision, duplicateRevision].map(job => action(job.id, "approve", 204)));
const [updated, duplicate] = await Promise.all([publish(revision.id), publish(duplicateRevision.id)]);
assert.deepEqual(duplicate, updated);
const v2 = find(updated, "packing-supplies");
assert.equal(v2.testId, packing.testId);
assert.equal(v2.versionNumber, 2);
assert.notEqual(v2.versionId, packing.versionId);
assert.ok(updated.filter(test => test.sourceTestId !== "packing-supplies").every(test =>
  test.versionId === find(v1, test.sourceTestId).versionId));
const stale = await stage(source);
assert.ok(stale.publicationItems.every(test => test.status === "duplicate"));
await action(stale.id, "approve", 204);
assert.deepEqual(await publish(stale.id), v1);
const [latest] = await toeic();
assert.equal(latest.title, "Packing Supplies · Bản sửa");
assert.equal(latest.activeAttemptId, old.id);
assert.equal((await createAttempt(packing)).id, old.id);
const resumed = await json(`/attempts/${old.id}`, 200, { cookie: learner });
assert.equal(resumed.test.title, old.test.title);
assert.deepEqual(resumed.questions, old.questions);
assert.equal(resumed.answers[0].answer, "B");
assert.equal(await sha(await request(mediaPath(old, "audio"), 200, { cookie: learner })), oldAudio.sha256);
assert.equal(await sha(await request(mediaPath(old, "image"), 200, { cookie: learner })), oldImage.sha256);
const newAttempt = await createAttempt(packing, other);
assert.equal(newAttempt.test.title, latest.title);
assert.notEqual(old.questions[0].listening.id, newAttempt.questions[0].listening.id);
assert.notEqual(old.questions[0].id, newAttempt.questions[0].id);
const revisedAudio = revision.draft.assets.find(asset => asset.id === "packing-audio-revised");
const revisedImage = revision.draft.assets.find(asset => asset.id === "packing-image-revised");
assert.notEqual(revisedAudio.sha256, oldAudio.sha256);
assert.notEqual(revisedImage.sha256, oldImage.sha256);
assert.equal(await sha(await request(mediaPath(newAttempt, "audio"), 200, { cookie: other })), revisedAudio.sha256);
assert.equal(await sha(await request(mediaPath(newAttempt, "image"), 200, { cookie: other })), revisedImage.sha256);
await request(`/attempts/${old.id}/media/${newAttempt.questions[0].listening.id}/audio`, 404, { cookie: learner });
await answer(newAttempt, "A", other);
assert.equal((await submit(old)).correctCount, 1);
assert.equal((await submit(newAttempt, other)).correctCount, 1);
assert.match((await json(`/attempts/${old.id}/transcripts`, 200, { cookie: learner }))[0].lines[1], /cardboard boxes/);
assert.match((await json(`/attempts/${newAttempt.id}/transcripts`, 200, { cookie: other }))[0].lines[0], /stacking boxes/);

const single = await stage("dol-sample-test");
await action(single.id, "approve", 204);
const [reading] = await publish(single.id);
const dol = await stage("dol-sample-collection");
assert.equal(find(dol.publicationItems, reading.sourceTestId).status, "duplicate");
await action(dol.id, "approve", 204);
const dolVersions = await publish(dol.id);
assert.equal(find(dolVersions, reading.sourceTestId).versionId, reading.versionId);
assert.ok((await catalog("exam=ielts&skill=reading&track=academic&part=1&collection=etl-fixture")).some(test => test.id === reading.testId));
const readingAttempt = await createAttempt(reading);
assert.match(readingAttempt.questions[0].passage.documents[0], /seed banks/);
assert.equal(readingAttempt.questions[0].questionType, "matching-headings");
const listening = find(dolVersions, "community-workshop");
assert.ok((await catalog("exam=ielts&skill=listening&part=1&collection=etl-fixture")).some(test => test.id === listening.testId));
const ielts = await createAttempt(listening);
assert.equal(ielts.questions[0].questionType, "form-completion");
await answer(ielts, "Foster");
assert.equal((await submit(ielts)).correctCount, 1);
assert.match((await json(`/attempts/${ielts.id}/transcripts`, 200, { cookie: learner }))[0].lines[0], /Foster/);

console.log("B7.3: Admin media, reject/approve/publish, deduplication, catalog, and old/new attempts with pinned media and grading passed.");
