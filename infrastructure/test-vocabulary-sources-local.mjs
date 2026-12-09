import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const composeProject = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
const endpoint = "/admin/etl/jobs";

async function request(path, status, { cookie, method, body, headers } = {}) {
  const result = await fetch(origin + "/api/backend" + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { Origin: origin, Connection: "close", ...(cookie && { Cookie: cookie }),
      ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(result.status, status, () => `${method ?? "request"} ${path}`);
  return result;
}

const json = (path, status, options) => request(path, status, options).then(result => result.json());
async function session(action, body) {
  const result = await request(`/auth/${action}`, action === "login" ? 200 : 201, { body });
  return result.headers.get("set-cookie").split(";")[0];
}
const register = () => session("register", {
  email: `b81-${randomUUID()}@example.test`, displayName: "Kiểm thử nguồn từ", password: randomUUID(),
});
const [admin, learner, other] = await Promise.all([
  session("login", { email: "admin@dailyenglish.local", password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only" }),
  register(), register(),
]);

const catalog = filters => json(`/practice-tests?${filters}`, 200, { cookie: learner });
const createAttempt = testId => json("/attempts", 201, { cookie: learner, body: { testId, mode: "practice", targetCorrect: 1 } });
const submit = attempt => request(`/attempts/${attempt.id}/submit`, 200, {
  cookie: learner, method: "POST", headers: { "Idempotency-Key": randomUUID() },
});
const words = (exam, query = "", cookie = learner) => json(`/vocabulary/words?exam=${exam}${query}`, 200, { cookie });
const source = (attempt, filters = "", cookie = learner) => json(`/attempts/${attempt.id}/vocabulary${filters}`, 200, { cookie });
const save = (attempt, word, options = {}) => json("/vocabulary/words", options.status ?? 201, {
  cookie: options.cookie ?? learner,
  body: { lemma: word.lemma, exam: word.exam, sourceAttemptId: attempt.id,
    sourceQuestionId: word.sourceQuestionId, sourceOccurrenceId: word.id, ...options.body },
});

async function publish(fixture, filters) {
  const { id } = await json(endpoint, 201, { cookie: admin, body: { fixture } });
  let staged;
  for (let i = 0; i < 100; i++) {
    staged = await json(`${endpoint}/${id}`, 200, { cookie: admin });
    if (staged.status === "staged") break;
    assert.ok(["queued", "running"].includes(staged.status), JSON.stringify(staged));
    await delay(400);
  }
  assert.equal(staged.status, "staged");
  if (filters) assert.deepEqual(await catalog(filters), []);
  assert.ok(staged.stagedTests.every(test => test.publishedVersionId == null || !filters));
  await request(`${endpoint}/${id}/approve`, 204, { cookie: admin, method: "POST" });
  if (filters) assert.deepEqual(await catalog(filters), []);
  return (await json(`${endpoint}/${id}/publish`, 200, { cookie: admin, method: "POST" })).tests;
}

const legacyTest = (await catalog("exam=toeic&part=5")).find(test => test.title.includes("Office Operations"));
const legacyAttempt = await createAttempt(legacyTest.id);
await request(`/attempts/${legacyAttempt.id}/vocabulary`, 401);
await request(`/attempts/${legacyAttempt.id}/vocabulary`, 404, { cookie: other });
await request(`/attempts/${legacyAttempt.id}/vocabulary`, 409, { cookie: learner });
await submit(legacyAttempt);
const backfilled = (await source(legacyAttempt, "?kind=question")).items.find(word => word.lemma === "coordinator");
assert.match(backfilled.context, /office coordinator/);
assert.equal(backfilled.sourceQuestionId, legacyAttempt.questions[2].id);
const oldWord = await json("/vocabulary/words", 201, { cookie: learner, body: {
  lemma: "register", exam: "toeic", sourceAttemptId: legacyAttempt.id, sourceQuestionId: legacyAttempt.questions[0].id,
} });
assert.equal(oldWord.sourceKind, "mistakes");
assert.match(oldWord.context, /must register/);

const original = await publish("study4-sample-collection", "exam=toeic&part=1&collection=etl-fixture");
const reading = original.find(test => test.sourceTestId === "updated-delivery-hours");
const listening = original.find(test => test.sourceTestId === "packing-supplies");
const questionAttempt = await createAttempt(reading.testId);
const oldListening = await createAttempt(listening.testId);
await Promise.all([submit(questionAttempt), submit(oldListening)]);
const questionWord = (await source(questionAttempt, "?kind=question")).items.find(word => word.lemma === "dispatch");
assert.equal(questionWord.testVersionId, reading.versionId);
assert.equal(questionWord.kind, "question");
assert.match(questionWord.context, /dispatch office/);
assert.equal(questionWord.partOfSpeech, "noun");
assert.ok(questionWord.meaning && questionWord.definition && questionWord.phonetic && questionWord.example);
await save(questionAttempt, questionWord, { cookie: other, status: 404 });
await save(questionAttempt, questionWord, { body: { lemma: "inventory" }, status: 404 });
await save(questionAttempt, questionWord, { body: { sourceQuestionId: oldListening.questions[0].id }, status: 404 });
const [savedQuestion, duplicateQuestion] = await Promise.all([save(questionAttempt, questionWord), save(questionAttempt, questionWord)]);
assert.deepEqual(savedQuestion, duplicateQuestion);
assert.equal(savedQuestion.sourceOccurrenceId, questionWord.id);
assert.equal((await words("toeic")).filter(word => word.lemma === "dispatch").length, 1);
assert.deepEqual(new Set((await words("toeic", "&source=mistakes")).map(word => word.id)), new Set([oldWord.id, savedQuestion.id]));

const oldTranscript = await source(oldListening, "?kind=transcript");
const cardboard = oldTranscript.items.find(word => word.lemma === "cardboard");
assert.equal(cardboard.clipId, oldListening.questions[0].listening.id);
assert.match(cardboard.context, /stacking cardboard boxes/);
await save(oldListening, cardboard);

const dol = await publish("dol-sample-collection", "exam=ielts&skill=listening&part=1&collection=etl-fixture");
const [ieltsReading, ieltsListening] = await Promise.all(["urban-seed-banks", "community-workshop"]
  .map(id => createAttempt(dol.find(test => test.sourceTestId === id).testId)));
await Promise.all([submit(ieltsReading), submit(ieltsListening)]);
const passage = await source(ieltsReading, "?kind=passage");
const seed = passage.items.find(word => word.lemma === "seed" && word.frequency === 2);
assert.equal(seed.passageId, ieltsReading.questions[0].passage.id);
assert.equal(seed.sourceQuestionId, ieltsReading.questions[0].id);
assert.equal(seed.context, "Urban seed banks lend seeds to local gardeners.");
const apron = (await source(ieltsListening, "?kind=transcript")).items.find(word => word.lemma === "apron");
assert.equal(apron.clipId, ieltsListening.questions[0].listening.id);
assert.match(apron.context, /bring an apron/);
await save(ieltsReading, apron, { status: 404 });
const savedIelts = await Promise.all([save(ieltsReading, seed), save(ieltsListening, apron)]);
const savedRows = await words("ielts");
assert.deepEqual(savedRows.map(word => word.id).sort(), savedIelts.map(word => word.id).sort());
assert.deepEqual(await words("ielts", "", other), []);
assert.equal((await source(ieltsReading, "?kind=passage")).items.find(word => word.id === seed.id).isSaved, true);
await request(`/attempts/${ieltsReading.id}/vocabulary?page=0`, 400, { cookie: learner });
await request(`/attempts/${ieltsReading.id}/vocabulary?kind=other`, 400, { cookie: learner });
assert.deepEqual((await source(ieltsReading, "?kind=transcript")).items, []);

const quiz = await json("/vocabulary/quiz", 201, { cookie: learner, body: { sessionId: randomUUID(), exam: "toeic", dueOnly: false } });
const exercise = quiz.exercises.find(item => item.wordId === savedQuestion.id);
const answer = String(exercise.options.indexOf(savedQuestion.meaning));
const grade = await json("/vocabulary/quiz/answers", 200, { cookie: learner, body: {
  wordId: exercise.wordId, exerciseId: exercise.exerciseId, answer,
} });
assert.equal(grade.newMemoryStatus, "remembered");
const knownRows = await words("toeic");
const duplicate = await publish("study4-sample-collection");
assert.deepEqual(duplicate.map(test => test.versionId), original.map(test => test.versionId));
const revised = await publish("study4-sample-collection-revised");
const newListeningVersion = revised.find(test => test.sourceTestId === "packing-supplies");
assert.notEqual(newListeningVersion.versionId, listening.versionId);
const newListening = await createAttempt(newListeningVersion.testId);
await submit(newListening);
const newTranscript = await source(newListening, "?kind=transcript");
assert.ok(newTranscript.items.some(word => word.lemma === "stack" && word.testVersionId === newListeningVersion.versionId));
assert.ok(newTranscript.items.every(word => word.lemma !== "cardboard"));
const reopened = await source(oldListening, "?kind=transcript");
assert.deepEqual(reopened.items.map(word => word.id), oldTranscript.items.map(word => word.id));
assert.equal(reopened.items.find(word => word.id === cardboard.id).context, cardboard.context);
assert.deepEqual(await words("toeic"), knownRows);
assert.deepEqual(await words("ielts"), savedRows);

if (composeProject) {
  const output = execFileSync("docker", ["compose", "-p", composeProject, "exec", "-T", "api", "dotnet",
    "DailyEnglish.Api.dll", "--index-vocabulary"], { encoding: "utf8", timeout: 45000 });
  assert.match(output, /Added 0 vocabulary occurrences/);
  assert.deepEqual(await words("toeic"), knownRows);
}
console.log("B8.1: published TOEIC/IELTS contexts, exact provenance, frequencies, authorization, deduplication and retained review states verified.");
