import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";

async function call(path, status, { cookie, body, key, post } = {}) {
  const headers = new Headers({ Origin: origin });
  if (cookie) headers.set("Cookie", cookie);
  if (body) headers.set("Content-Type", "application/json");
  if (key) headers.set("Idempotency-Key", key);
  const response = await fetch(origin + "/api/backend" + path, {
    method: body || post ? "POST" : "GET", headers, body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (response.status !== status) assert.fail(`${path}: expected ${status}, got ${response.status} ${await response.text()}`);
  return response;
}

async function register() {
  const response = await call("/auth/register", 201, { body: {
    email: `b3-${randomUUID()}@example.test`, displayName: "Kiểm thử B3", password: randomUUID(),
  } });
  return response.headers.get("set-cookie").split(";")[0];
}

const cookie = await register();
const other = await register();
const read = (path, status = 200, viewer = cookie) => call(path, status, { cookie: viewer }).then(response => response.json());
const send = (path, status, body, viewer = cookie) => call(path, status, { cookie: viewer, body }).then(response => response.json());
async function vocabularyTotals(viewer = cookie) {
  const { completedAttempts, savedWords, masteredWords, totalXp, targetsMet, personalRecords } = await read("/progress/summary", 200, viewer);
  return { completedAttempts, savedWords, masteredWords, totalXp, targetsMet, personalRecords };
}
const test = (await read("/practice-tests?exam=toeic&part=5")).find(item => item.title === "TOEIC Part 5 · Office Operations");
const attempt = await send("/attempts", 201, { testId: test.id, mode: "practice", targetCorrect: 1 });
const path = `/attempts/${attempt.id}`;
const [first, second] = attempt.questions;
const source = { exam: "toeic", lemma: "revised", sourceAttemptId: attempt.id, sourceQuestionId: second.id };
await send("/vocabulary/words", 409, source);
await send(path + "/answers", 200, { questionId: first.id, answer: "A", clientMutationId: randomUUID(), baseRevision: 0 });
const submission = await (await call(path + "/submit", 200, { cookie, key: randomUUID(), post: true })).json();
assert.equal(submission.awardedXp, 0);
const mistakes = await read(path + "/mistakes");
assert.equal(mistakes.find(item => item.questionId === second.id).vocabularyLemma, "revised");
await send("/vocabulary/words", 404, source, other);
await send("/vocabulary/words", 404, { ...source, lemma: "deposit" });
await send("/vocabulary/words", 409, { ...source, sourceQuestionId: first.id, lemma: "register" });
const [word, duplicate] = await Promise.all([send("/vocabulary/words", 201, source), send("/vocabulary/words", 201, source)]);
assert.deepEqual(duplicate, word);
assert.equal(word.memoryStatus, "new");
assert.equal((await read(path + "/mistakes")).find(item => item.questionId === second.id).vocabularySaved, true);
assert.match(word.context, /on Monday/);
assert.deepEqual(await read("/vocabulary/words?exam=toeic&source=mistakes&due=true"), [word]);
assert.deepEqual(await read("/vocabulary/words", 200, other), []);
assert.deepEqual(await vocabularyTotals(), { completedAttempts: 1, savedWords: 1, masteredWords: 0, totalXp: 0, targetsMet: 1, personalRecords: 0 });

const start = (sessionId = randomUUID(), dueOnly = false) => send("/vocabulary/quiz", 201, { exam: "toeic", sessionId, dueOnly });
const quizId = randomUUID();
const quiz = await start(quizId, true);
assert.deepEqual(await start(quizId, true), quiz);
assert.deepEqual(await read(`/vocabulary/quiz/${quizId}`), quiz);
await read(`/vocabulary/quiz/${quizId}`, 404, other);
const [exercise] = quiz.exercises;
assert.equal(exercise.result, null);
assert.equal(exercise.options.length, 4);
const right = item => ({
  exerciseId: item.exerciseId, wordId: item.wordId,
  answer: String(item.options.indexOf(word.meaning)),
});
const answerPath = "/vocabulary/quiz/answers";
const correct = right(exercise);
await send(answerPath, 404, correct, other);
await send(answerPath, 400, { ...correct, answer: "4" });
const wrong = { ...correct, answer: String((Number(correct.answer) + 1) % 4) };
const failure = await send(answerPath, 200, wrong);
assert.equal(failure.correct, false);
assert.equal(failure.newMemoryStatus, "learning");
assert.equal(failure.awardedXp, 0);
assert.deepEqual(await send(answerPath, 200, wrong), failure);
await send(answerPath, 409, correct);
assert.deepEqual(await read("/vocabulary/words?exam=toeic&due=true"), []);

const next = await Promise.all([start(), start()]);
const graded = await Promise.all(next.map(item => send(answerPath, 200, right(item.exercises[0]))));
assert.equal(graded.reduce((xp, result) => xp + result.awardedXp, 0), 10);
assert.ok(graded.every(result => result.correct && result.newMemoryStatus === "remembered"));
const lastQuiz = await start();
const last = await send(answerPath, 200, right(lastQuiz.exercises[0]));
assert.equal(last.newMemoryStatus, "mastered");
assert.equal(last.awardedXp, 0);
const [mastered] = await read("/vocabulary/words?memoryStatus=mastered");
assert.equal(mastered.id, word.id);
assert.equal(mastered.dueAt, last.dueAt);
assert.deepEqual(await vocabularyTotals(), { completedAttempts: 1, savedWords: 1, masteredWords: 1, totalXp: 10, targetsMet: 1, personalRecords: 0 });
assert.deepEqual(await vocabularyTotals(other), { completedAttempts: 0, savedWords: 0, masteredWords: 0, totalXp: 0, targetsMet: 0, personalRecords: 0 });
const feed = await read("/progress/activities?page=1&pageSize=2");
assert.equal(feed.hasMore, true);
assert.equal(feed.items.length, 2);
assert.ok((await read("/progress/activities?page=2&pageSize=2")).items.every(x => !feed.items.some(y => y.id === x.id)));
const attempts = await read("/progress/activities?kind=attempt");
assert.equal(attempts.items[0].id, attempt.id);
assert.equal(attempts.items[0].xp, 0);
const quizzes = await read("/progress/activities?kind=vocabulary");
assert.equal(quizzes.items.length, 4);
assert.equal(quizzes.items.reduce((xp, item) => xp + item.xp, 0), 10);
await call("/auth/logout", 204, { cookie, post: true });
await call("/auth/logout", 204, { cookie: other, post: true });
console.log("B3 passed: wrong-answer source, private library, quiz retry/concurrency, all memory states, due dates, XP and paginated history.");
