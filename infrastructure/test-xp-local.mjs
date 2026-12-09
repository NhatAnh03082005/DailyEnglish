import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = new URL(process.env.DAILYENGLISH_TEST_ORIGIN);
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.ok(/^dailyenglish-(?:b9|ci)-[a-z0-9-]+$/.test(project), "Use an isolated Docker project.");
assert.ok(origin.hostname === "localhost" && origin.port && origin.port !== "3000");
const compose = (args) => execFileSync("docker", ["compose", "-p", project, ...args], { encoding: "utf8", timeout: 20000 }).trim();
assert.equal(compose(["port", "web", "3000"]), `127.0.0.1:${origin.port}`);
const sql = (statement) => compose(["exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
  "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", statement]);
const uuid = (id) => {
  assert.match(id, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  return `'${id}'`;
};

async function call(path, status, { cookie, body, key } = {}) {
  const response = await fetch(new URL(`/api/backend${path}`, origin), {
    method: body || key ? "POST" : "GET", body: body && JSON.stringify(body),
    headers: { Origin: origin.origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }),
      ...(key && { "Idempotency-Key": key }) },
    signal: AbortSignal.timeout(20000),
  });
  if (response.status !== status) assert.fail(`${path}: ${response.status} instead of ${status}: ${await response.text()}`);
  return response;
}

async function session(action, credentials) {
  const response = await call(`/auth/${action}`, action === "register" ? 201 : 200, { body: credentials });
  return response.headers.get("set-cookie").split(";")[0];
}
const identity = { email: `b9-${randomUUID()}@example.test`, displayName: "Kiểm thử XP", password: randomUUID() };
const firstTab = await session("register", identity);
const secondTab = await session("login", { email: identity.email, password: identity.password });
assert.notEqual(firstTab, secondTab);
const other = await session("register", { ...identity, email: `other-${identity.email}` });
const read = (path, cookie = firstTab, status = 200) => call(path, status, { cookie }).then(response => response.json());
const send = (path, body, status = 200, cookie = firstTab) => call(path, status, { cookie, body }).then(response => response.json());
const summary = () => read("/progress/summary");

const test = (await read("/practice-tests?exam=toeic&part=5")).find(x => x.title.endsWith("Office Operations"));
const create = (targetCorrect) => send("/attempts", { testId: test.id, mode: "practice", targetCorrect }, 201);
const key = ["A", "B", "C", "D", "A"];
async function save(attempt, values, cookie = firstTab) {
  for (const [index, answer] of values.entries()) await send(`/attempts/${attempt.id}/answers`, {
    questionId: attempt.questions[index].id, answer, clientMutationId: randomUUID(), baseRevision: index,
  }, 200, cookie);
}
const submit = (attempt, cookie = firstTab, idempotency = randomUUID()) =>
  call(`/attempts/${attempt.id}/submit`, 200, { cookie, key: idempotency }).then(response => response.json());
const age = (attempt) => sql(`UPDATE practice_attempts SET "StartedAt" = now() - interval '10 minutes' WHERE "Id" = ${uuid(attempt.id)}`);
const rewards = (result) => Object.fromEntries(result.rewards.map(({ kind, xp }) => [kind, xp]));

const blank = await create(1);
assert.equal((await summary()).totalXp, 0);
assert.equal((await submit(blank)).awardedXp, 0);
const partial = await create(1);
await save(partial, key.slice(0, 2));
age(partial);
const partialResult = await submit(partial);
assert.equal(partialResult.targetMet, true);
assert.equal(partialResult.xpEligibility, "insufficient-answers");
assert.deepEqual(rewards(partialResult), {});
const fast = await create(3);
await save(fast, key);
sql(`UPDATE practice_attempts SET "StartedAt" = now() - interval '1 second' WHERE "Id" = ${uuid(fast.id)}`);
assert.equal((await submit(fast)).xpEligibility, "too-fast");

const qualified = await create(3);
await save(qualified, key.slice(0, 4));
age(qualified);
const idempotency = randomUUID();
const [practice, competing] = await Promise.all([submit(qualified, firstTab, idempotency), submit(qualified, secondTab)]);
assert.deepEqual(competing, practice);
assert.deepEqual(await submit(qualified, secondTab, idempotency), practice);
assert.deepEqual(await read(`/attempts/${qualified.id}/result`), practice);
assert.equal(practice.awardedXp, 25);
assert.deepEqual(rewards(practice), { "practice-completion": 10, "target-met": 10, "target-exceeded": 5 });

for (const [target, count, expected] of [[1, 4, { "practice-repeat": 3 }], [3, 4, {}], [3, 5, { "personal-record": 10 }]]) {
  const attempt = await create(target);
  await save(attempt, key.slice(0, count));
  age(attempt);
  const result = await submit(attempt);
  assert.equal(result.targetMet, true);
  assert.deepEqual(rewards(result), expected);
}
for (const expected of [2, 0]) {
  const retry = await send(`/attempts/${qualified.id}/retry-mistakes`, { targetCorrect: 1 }, 201);
  await save(retry, ["A"]);
  age(retry);
  assert.equal((await submit(retry)).awardedXp, expected);
}
assert.equal((await summary()).totalXp, 40);
assert.equal((await summary()).personalRecords, 1);
assert.equal((await summary()).targetsMet, 6);

const words = await Promise.all(["register", "revised", "coordinator", "refund", "deposit"].map((lemma, index) =>
  send("/vocabulary/words", { exam: "toeic", lemma, sourceAttemptId: blank.id, sourceQuestionId: blank.questions[index].id }, 201)));
await read("/vocabulary/words?exam=toeic&due=true"); // Same read used by flashcards.
assert.equal((await summary()).totalXp, 40);

const start = () => send("/vocabulary/quiz", { sessionId: randomUUID(), exam: "toeic", dueOnly: false, mode: "rewrite" }, 201);
const wordExercise = (quiz, word) => quiz.exercises.find(exercise => exercise.wordId === word.id);
const answer = (quiz, word, cookie = firstTab, value = word.lemma) => {
  const exercise = wordExercise(quiz, word);
  return send("/vocabulary/quiz/answers", { wordId: word.id, exerciseId: exercise.exerciseId, answer: value }, 200, cookie);
};
const ageQuiz = (quiz) => sql(`UPDATE word_quizzes SET "StartedAt" = now() - interval '1 minute' WHERE "Id" = ${uuid(quiz.id)}`);
const markDue = (word, days) => sql(`UPDATE learner_words SET "DueAt" = now() - interval '1 minute',
  "LastCorrectAt" = now() - interval '1 minute' - make_interval(days => ${days}) WHERE "Id" = ${uuid(word.id)}`);

const [mainQuiz, parallelQuiz] = await Promise.all([start(), start()]);
ageQuiz(mainQuiz);
const [one, duplicate, across] = await Promise.all([
  answer(mainQuiz, words[0]), answer(mainQuiz, words[0], secondTab), answer(parallelQuiz, words[0], secondTab),
]);
assert.deepEqual(duplicate, one);
assert.equal(one.awardedXp + across.awardedXp, 10);
for (const word of words.slice(1, 4)) assert.deepEqual(rewards(await answer(mainQuiz, word)), { "word-new": 10 });
const finished = await answer(mainQuiz, words[4]);
assert.deepEqual(rewards(finished), { "quiz-completion": 5, "word-new": 10 });
assert.deepEqual(await answer(mainQuiz, words[4], secondTab), finished);

const [secondThreeDayWord, dueThree, dueSeven, oneDayWord, masteryWord] = words;
// Use separate words for each elapsed interval so the UTC daily cap remains in effect.
markDue(oneDayWord, 1);
const [quizA, quizB] = await Promise.all([start(), start()]);
const dueRace = await Promise.all([answer(quizA, oneDayWord), answer(quizB, oneDayWord, secondTab)]);
assert.deepEqual(dueRace.map(result => result.awardedXp).sort((a, b) => a - b), [0, 4]);
await answer(await start(), dueThree); // Two consecutive correct answers schedule three days.
markDue(dueThree, 3);
assert.deepEqual(rewards(await answer(await start(), dueThree)), { "word-due": 4, "word-recall-3": 3 });
await answer(await start(), dueSeven);
await answer(await start(), dueSeven); // Three consecutive correct answers schedule seven days.
markDue(dueSeven, 7);
assert.deepEqual(rewards(await answer(await start(), dueSeven)), { "word-due": 4, "word-recall-7": 6 });

const secondFull = await start();
ageQuiz(secondFull);
markDue(secondThreeDayWord, 3);
markDue(masteryWord, 1);
for (const word of words) assert.ok(!("quiz-completion" in rewards(await answer(secondFull, word))));
const milestoneResult = await answer(await start(), masteryWord);
assert.deepEqual(rewards(milestoneResult), { "word-mastery": 15 });
assert.equal((await summary()).masteredWords, 5);
await answer(await start(), masteryWord, firstTab, "wrong");
for (let i = 0; i < 3; i++) assert.equal((await answer(await start(), masteryWord)).awardedXp, 0);

const final = await summary();
assert.equal(final.totalXp, 142);
assert.equal((await read("/progress/summary", other)).totalXp, 0);
const history = await read("/progress/activities?pageSize=50");
assert.equal(history.hasMore, false);
assert.equal(history.items.reduce((sum, activity) => sum + activity.xp, 0), final.totalXp);
assert.equal(history.items.find(activity => activity.id === qualified.id).xp, 25);
assert.equal(history.items.find(activity => activity.id === mainQuiz.id).xp +
  history.items.find(activity => activity.id === parallelQuiz.id).xp, 55);
const ledgerTotal = sql(`SELECT sum("Xp") FROM xp_ledger WHERE "UserId" = (SELECT "UserId" FROM practice_attempts WHERE "Id" = ${uuid(qualified.id)})`);
assert.equal(Number(ledgerTotal), final.totalXp);

const [academic] = await read("/practice-tests?exam=ielts&skill=reading&track=academic", other);
const fixtures = JSON.parse(await readFile(new URL("../backend/DailyEnglish.Api/Catalog/Media/IeltsReading/samples.json", import.meta.url)));
const readingKey = fixtures.find(fixture => fixture.track === "academic").sections.flatMap(section => section.questions)
  .map(question => question.correct ?? question.accepted[0]);
const ieltsSetup = { testId: academic.id, mode: "practice", target: { kind: "ielts-band", value: 6.5 } };
const ieltsShort = await send("/attempts", ieltsSetup, 201, other);
await save(ieltsShort, readingKey.slice(0, 27), other);
age(ieltsShort);
const ieltsShortResult = await submit(ieltsShort, other);
assert.equal(ieltsShortResult.targetMet, true);
assert.equal(ieltsShortResult.xpEligibility, "insufficient-answers");
const ieltsQualified = await send("/attempts", ieltsSetup, 201, other);
await save(ieltsQualified, readingKey.slice(0, 30), other);
age(ieltsQualified);
const ieltsReward = await submit(ieltsQualified, other);
assert.equal(ieltsReward.readingBand, 7);
assert.deepEqual(rewards(ieltsReward), { "practice-completion": 15, "target-met": 10, "target-exceeded": 5 });
assert.equal((await read("/progress/summary", other)).totalXp, 30);
for (const [count, value, band, expected] of [
  [31, 6.5, 7, { "practice-repeat": 4 }],
  [33, 7, 7.5, { "personal-record": 10, "target-met": 10, "target-exceeded": 5 }],
]) {
  const attempt = await send("/attempts", { ...ieltsSetup, target: { kind: "ielts-band", value } }, 201, other);
  await save(attempt, readingKey.slice(0, count), other);
  age(attempt);
  const result = await submit(attempt, other);
  assert.equal(result.readingBand, band);
  assert.deepEqual(rewards(result), expected);
}
assert.equal((await read("/progress/summary", other)).totalXp, 59);
console.log(`B9 passed: two sessions, reward eligibility, same-day caps, replay, mastery, spaced recall and progress (${final.totalXp} XP).`);
