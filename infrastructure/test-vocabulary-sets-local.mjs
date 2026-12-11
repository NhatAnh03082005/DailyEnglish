import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const adminSets = "/admin/etl/word-sets";
const studentSets = "/vocabulary/sets";
const sourcePath = "/admin/etl/word-sources";

async function request(path, status, { cookie, method, body, requestOrigin = origin } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { Origin: requestOrigin, Connection: "close", ...(cookie && { Cookie: cookie }),
      ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status !== status) assert.fail(`${path}: expected ${status}, got ${response.status} ${await response.text()}`);
  return response;
}
const json = async (path, status, options) => (await request(path, status, options)).json();
const cookie = async (path, status, body) =>
  (await request(path, status, { body })).headers.get("set-cookie").split(";")[0];
const [admin, learner] = await Promise.all([
  cookie("/auth/login", 200, { email: "admin@dailyenglish.local",
    password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only" }),
  cookie("/auth/register", 201, { email: `vocab-sets-${randomUUID()}@example.test`,
    displayName: "Kiểm thử bộ từ", password: randomUUID() }),
]);
const sources = async (filters = {}) => (await json(`${sourcePath}?${new URLSearchParams(filters)}`, 200, { cookie: admin })).items;
const list = async exam => (await json(`${studentSets}?exam=${exam}`, 200, { cookie: learner })).items;
const save = (id, body, status, options = {}) => json(`${adminSets}/${id}`, status, { cookie: admin, method: "PUT", body, ...options });
const publish = (id, revision, status = 200, options) =>
  json(`${adminSets}/${id}/publish`, status, { cookie: admin, body: { revision }, ...options });

await request(studentSets, 401);
await request(adminSets, 403, { cookie: learner });
await request(`${sourcePath}?exam=toeic`, 403, { cookie: learner });
await request(`${sourcePath}?exam=other`, 400, { cookie: admin });
await request(`${sourcePath}?exam=toeic&page=0`, 400, { cookie: admin });
const initial = await json("/vocabulary/words", 200, { cookie: learner });
const suffix = randomUUID().slice(0, 8);

async function reviewFixture(fixture, beforeRelease) {
  const { id } = await json("/admin/etl/jobs", 201, { cookie: admin, body: { fixture } });
  const path = `/admin/etl/jobs/${id}`;
  for (let i = 0; i < 100; i++) {
    const state = await json(path, 200, { cookie: admin });
    if (state.status === "staged") {
      if (beforeRelease) await beforeRelease();
      await request(`${path}/approve`, 204, { cookie: admin, method: "POST" });
      return (await json(`${path}/publish`, 200, { cookie: admin, method: "POST" })).tests;
    }
    assert.ok(["running", "queued"].includes(state.status), JSON.stringify(state));
    await delay(400);
  }
  assert.fail(`Fixture ${fixture} did not reach staging`);
}

const dolSearch = { exam: "ielts", kind: "passage", q: "Urban seed banks" };
const dol = await reviewFixture("dol-sample-collection", async () => {
  assert.deepEqual(await sources(dolSearch), [], "Use a fresh Docker test database for checking the staging boundary");
});
const seedOptions = (await sources(dolSearch)).filter(word => word.lemma === "seed");
const seed = seedOptions.find(word => word.frequency === 2);
assert.ok(seedOptions.length > 1 && seed);
assert.equal(seed.testVersionId, dol.find(test => test.sourceTestId === "urban-seed-banks").versionId);
const apron = (await sources({ exam: "ielts", kind: "transcript", q: "apron" }))
  .find(word => word.testVersionId === dol.find(test => test.sourceTestId === "community-workshop").versionId);
assert.match(apron.context, /bring an apron/);
const base = await reviewFixture("study4-sample-collection");
const studyListening = base.find(test => test.sourceTestId === "packing-supplies");
const cardboard = (await sources({ exam: "toeic", kind: "transcript", q: "cardboard" }))
  .find(word => word.testVersionId === studyListening.versionId);
const coordinator = (await sources({ exam: "toeic", kind: "question", q: "COORDINATOR" }))
  .find(word => word.context.includes("office coordinator"));
assert.match(cardboard.context, /stacking cardboard boxes/);
assert.match(coordinator.context, /office coordinator/);

const toeicId = randomUUID();
const ieltsId = randomUUID();
const toeic = { revision: 0, exam: "toeic", title: `  Từ vựng TOEIC · ${suffix}  `,
  description: "Câu hỏi và transcript", occurrenceIds: [coordinator.occurrenceId, cardboard.occurrenceId] };
const ielts = { revision: 0, exam: "ielts", title: `Từ vựng IELTS · ${suffix}`,
  description: "Đoạn đọc và transcript", occurrenceIds: [seed.occurrenceId, apron.occurrenceId] };
await save(toeicId, toeic, 403, { cookie: learner });
await save(toeicId, toeic, 403, { requestOrigin: "http://localhost:3010" });
await save(toeicId, { ...toeic, occurrenceIds: [] }, 400);
await save(toeicId, { ...toeic, occurrenceIds: [seed.occurrenceId] }, 400);
await save(toeicId, { ...toeic, occurrenceIds: [randomUUID()] }, 400);
await save(ieltsId, { ...ielts, occurrenceIds: seedOptions.slice(0, 2).map(word => word.occurrenceId) }, 400);
await save(ieltsId, { ...ielts, occurrenceIds: [seed.occurrenceId, seed.occurrenceId] }, 400);

const created = await save(toeicId, toeic, 201);
assert.equal(created.set.title, toeic.title.trim());
assert.equal(created.set.revision, 1);
assert.deepEqual(await save(toeicId, toeic, 200), created);
const draftIelts = await save(ieltsId, ielts, 201);
assert.equal(draftIelts.set.publishedAt, null);
await request(`${studentSets}/${toeicId}`, 404, { cookie: learner });
await request(`${studentSets}/${ieltsId}`, 404, { cookie: learner });
assert.ok(!(await list("toeic")).some(set => set.id === toeicId));
assert.ok(!(await list("ielts")).some(set => set.id === ieltsId));
const drafts = await json(`${adminSets}?exam=ielts`, 200, { cookie: admin });
assert.ok(drafts.items.some(set => set.id === ieltsId && set.publishedAt === null));
assert.deepEqual(await json(`${adminSets}/${ieltsId}`, 200, { cookie: admin }), draftIelts);

const editedToeic = { ...toeic, revision: 1, occurrenceIds: [cardboard.occurrenceId, coordinator.occurrenceId] };
const edited = await save(toeicId, editedToeic, 200);
assert.equal(edited.set.revision, 2);
assert.deepEqual(edited.words.map(word => word.lemma), ["cardboard", "coordinator"]);
await save(toeicId, { ...toeic, revision: 1 }, 409);
await publish(toeicId, 1, 409);
await publish(toeicId, 2, 403, { cookie: learner });
await publish(toeicId, 2, 403, { requestOrigin: "http://localhost:3010" });
const [published, retried, releasedIelts] = await Promise.all([
  publish(toeicId, 2), publish(toeicId, 2), publish(ieltsId, 1),
]);
assert.deepEqual(retried, published);
assert.ok(published.set.publishedAt && releasedIelts.set.publishedAt);
await save(toeicId, { ...editedToeic, revision: 2, title: "Sửa sau xuất bản" }, 409);
assert.deepEqual((await list("toeic")).find(set => set.id === toeicId), published.set);
assert.deepEqual((await list("ielts")).find(set => set.id === ieltsId), releasedIelts.set);
assert.ok(!(await list("toeic")).some(set => set.id === ieltsId));
assert.ok(!(await list("ielts")).some(set => set.id === toeicId));
const learnerView = { ...published, savedLemmas: [], words: published.words.map(word => ({ ...word, hasAudio: true })) };
assert.deepEqual(await json(`${studentSets}/${toeicId}`, 200, { cookie: learner }), learnerView);
const learnerIeltsView = { ...releasedIelts, savedLemmas: [], words: releasedIelts.words.map(word => ({ ...word, hasAudio: true })) };
assert.deepEqual(await json(`${studentSets}/${ieltsId}`, 200, { cookie: learner }), learnerIeltsView);
assert.deepEqual(releasedIelts.words, [seed, apron]);

const revision = await reviewFixture("study4-sample-collection-revised");
assert.notEqual(revision.find(test => test.sourceTestId === "packing-supplies").versionId, studyListening.versionId);
assert.deepEqual(await json(`${studentSets}/${toeicId}`, 200, { cookie: learner }), learnerView);
assert.deepEqual(await json("/vocabulary/words", 200, { cookie: learner }), initial);

const setWords = `${studentSets}/${toeicId}/words`;
const wordSource = { occurrenceId: cardboard.occurrenceId };
await request(setWords, 401, { body: wordSource });
await request(setWords, 403, { cookie: learner, body: wordSource, requestOrigin: "http://localhost:3010" });
await request(setWords, 404, { cookie: learner, body: { occurrenceId: seed.occurrenceId } });
const saved = await json(setWords, 201, { cookie: learner, body: wordSource });
assert.equal(saved.sourceSetId, toeicId);
assert.equal(saved.sourceAttemptId, null);
assert.equal(saved.sourceOccurrenceId, cardboard.occurrenceId);
assert.equal((await json(setWords, 201, { cookie: learner, body: wordSource })).id, saved.id);
assert.deepEqual((await json(`${studentSets}/${toeicId}`, 200, { cookie: learner })).savedLemmas, ["cardboard"]);
const audio = await request(`${studentSets}/${toeicId}/media/${cardboard.occurrenceId}/audio`, 200, { cookie: learner });
assert.equal(audio.headers.get("content-type"), "audio/mpeg");
const quiz = await json("/vocabulary/quiz", 201, { cookie: learner, body: {
  exam: "toeic", sessionId: randomUUID(), kind: "transcript", dueOnly: false, mode: "fill-blank", setId: toeicId,
} });
assert.equal(quiz.exercises.length, 2);
assert.equal(quiz.exercises[0].wordId, saved.id);
assert.match(quiz.exercises[0].prompt, /stacking _____ boxes/);
const ieltsSaved = await json(`${studentSets}/${ieltsId}/words`, 201, { cookie: learner, body: { occurrenceId: seed.occurrenceId } });
assert.equal(ieltsSaved.exam, "ielts");
assert.equal(ieltsSaved.sourceSetId, ieltsId);
const ieltsQuiz = await json("/vocabulary/quiz", 201, { cookie: learner, body: {
  exam: "ielts", sessionId: randomUUID(), dueOnly: false, mode: "choose-meaning", setId: ieltsId,
} });
assert.ok(ieltsQuiz.exercises.some(exercise => exercise.wordId === ieltsSaved.id));
await request("/vocabulary/quiz", 404, { cookie: learner, body: {
  exam: "ielts", sessionId: randomUUID(), dueOnly: false, setId: toeicId,
} });
console.log("Vocabulary sets: TOEIC/IELTS publication, pinned context, learner save, pronunciation and scoped quiz passed.");
