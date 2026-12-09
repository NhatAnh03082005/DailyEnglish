import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const api = `${origin}/api/backend`;

async function request(path, expected, { cookie, method, body, headers } = {}) {
  const response = await fetch(api + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status !== expected) assert.fail(`${path}: ${response.status}, expected ${expected}: ${await response.text()}`);
  return response;
}

async function register() {
  const response = await request("/auth/register", 201, { body: {
    email: `b82-${randomUUID()}@example.test`, displayName: "Kiểm thử B8.2", password: randomUUID(),
  } });
  return response.headers.get("set-cookie").split(";")[0];
}

const [learner, other] = await Promise.all([register(), register()]);
const read = (path, expected = 200, cookie = learner) => request(path, expected, { cookie }).then(response => response.json());
const send = (path, expected, body, cookie = learner) => request(path, expected, { body, cookie }).then(response => response.json());
const list = (query = "") => read(`/vocabulary/words${query ? `?${query}` : ""}`);
const stats = () => read("/progress/summary");

async function openTest(filters, title) {
  const tests = await read(`/practice-tests?${filters}`);
  const test = title ? tests.find(test => test.title.includes(title)) : tests[0];
  assert.ok(test, filters);
  return send("/attempts", 201, { testId: test.id, mode: "practice", targetCorrect: 1 });
}

async function complete(attempt, correctQuestion, answer) {
  if (correctQuestion) await send(`/attempts/${attempt.id}/answers`, 200, {
    questionId: correctQuestion.id, answer, clientMutationId: randomUUID(), baseRevision: 0,
  });
  await request(`/attempts/${attempt.id}/submit`, 200, {
    cookie: learner, method: "POST", headers: { "Idempotency-Key": randomUUID() },
  });
}

async function save(attempt, kind, lemma) {
  const path = `/attempts/${attempt.id}/vocabulary?kind=${kind}`;
  let match;
  for (let page = 1; ; page++) {
    const result = await read(`${path}&page=${page}`);
    match = result.items.find(item => item.lemma === lemma);
    if (match || !result.hasMore) break;
  }
  assert.ok(match, `${kind}/${lemma}`);
  return send("/vocabulary/words", 201, { exam: match.exam, lemma, sourceAttemptId: attempt.id,
    sourceQuestionId: match.sourceQuestionId, sourceOccurrenceId: match.id });
}

const [toeic, reading, listening] = await Promise.all([
  openTest("exam=toeic&part=5", "Office Operations"),
  openTest("exam=ielts&skill=reading&track=general&part=3"),
  openTest("exam=ielts&skill=listening&part=1", "Community workshop registration"),
]);
await Promise.all([complete(toeic, toeic.questions[2], "C"), complete(reading), complete(listening, listening.questions[0], "Foster")]);
const [revised, coordinator, entrance, surname] = await Promise.all([
  send("/vocabulary/words", 201, { exam: "toeic", lemma: "revised", sourceAttemptId: toeic.id, sourceQuestionId: toeic.questions[1].id }),
  save(toeic, "question", "coordinator"), save(reading, "passage", "entrance"), save(listening, "transcript", "surname"),
]);
assert.equal(coordinator.fromMistake, false);
assert.equal(surname.fromMistake, false);
assert.equal(revised.fromMistake, true);
assert.equal(entrance.fromMistake, true);
assert.deepEqual(await list("exam=toeic&source=question&due=true&memoryStatus=new"), [coordinator]);
assert.deepEqual(await list("exam=ielts&source=passage&due=true&memoryStatus=new"), [entrance]);
assert.deepEqual(await list("exam=ielts&source=transcript"), [surname]);
assert.deepEqual(await list("exam=ielts&source=mistakes"), [entrance]);
assert.deepEqual(await list("exam=toeic&source=mistakes"), [revised]);
assert.deepEqual(await list("exam=ielts&reviewMistakes=true"), []);
await read("/vocabulary/words?source=unknown", 400);
await request("/vocabulary/words", 401);
assert.deepEqual(await read("/vocabulary/words", 200, other), []);
for (const word of [revised, surname]) {
  const path = word.pronunciationUrl.replace(/^\/api/, "");
  const audio = await request(path, 200, { cookie: learner });
  assert.equal(audio.headers.get("content-type"), "audio/mpeg");
  assert.ok((await audio.arrayBuffer()).byteLength > 256);
  await request(path, 404, { cookie: other });
}
const initial = await stats();

// Flashcards read the same filtered library for either exam and for the combined due queue.
for (const exam of ["toeic", "ielts", undefined]) {
  assert.equal((await list(`due=true${exam ? `&exam=${exam}` : ""}`)).length, exam ? 2 : 4);
}
assert.ok((await list()).every(word => word.memoryStatus === "new" && word.correctCount === 0 && word.incorrectCount === 0));
assert.deepEqual(await stats(), initial);

const start = (word, mode, source, filters = {}) => {
  const body = { sessionId: randomUUID(), exam: word.exam, mode, source, dueOnly: false, ...filters };
  return send("/vocabulary/quiz", 201, body).then(quiz => ({ body, quiz }));
};
const answerPath = "/vocabulary/quiz/answers";
const schedule = (result, before, minutes) => {
  const delay = Date.parse(result.dueAt) - before - minutes * 60000;
  assert.ok(delay >= -1000 && delay < 10000, `${result.newMemoryStatus}: ${delay}ms`);
};
const cases = [
  { mode: "rewrite", status: "learning", minutes: 10, wrong: true },
  { mode: "choose-meaning", status: "remembered", minutes: 1440 },
  { mode: "fill-blank", status: "remembered", minutes: 4320 },
  { mode: "listen", status: "mastered", minutes: 10080 },
  { mode: "choose-word", status: "mastered", minutes: 10080 },
  { mode: "rewrite", status: "mastered", minutes: 10080 },
];

for (const [word, source] of [[revised, "mistakes"], [surname, "transcript"]]) {
  let latest;
  for (const [index, step] of cases.entries()) {
    const { body, quiz } = await start(word, step.mode, source, index === 0 ? { dueOnly: true, memoryStatus: "new" } : {});
    assert.equal(quiz.exam, word.exam);
    assert.equal(quiz.mode, step.mode);
    const [exercise] = quiz.exercises;
    assert.equal(quiz.exercises.length, 1);
    assert.equal(exercise.wordId, word.id);
    assert.equal(exercise.result, null);
    assert.equal(exercise.lemma, step.mode === "choose-meaning" ? word.lemma : null);
    assert.equal(exercise.phonetic, step.mode === "choose-meaning" ? word.phonetic : null);
    assert.deepEqual(await send("/vocabulary/quiz", 201, body), quiz);
    assert.deepEqual(await read(`/vocabulary/quiz/${quiz.id}`), quiz);
    await read(`/vocabulary/quiz/${quiz.id}`, 404, other);
    await send("/vocabulary/quiz", 409, { ...body, dueOnly: !body.dueOnly });

    let answer = step.wrong ? "definitely-wrong" : `  ${word.lemma.toUpperCase()}  `;
    if (exercise.options.length) {
      assert.equal(new Set(exercise.options).size, 4);
      answer = String(exercise.options.indexOf(step.mode === "choose-meaning" ? word.meaning : word.lemma));
      assert.notEqual(answer, "-1");
    }
    if (step.mode === "fill-blank") {
      assert.equal(exercise.prompt.split("_____").length, 2);
      assert.ok(!exercise.prompt.toLowerCase().includes(word.lemma));
    }
    if (step.mode === "listen") {
      const path = exercise.audioUrl.replace(/^\/api/, "");
      assert.ok(!path.includes(word.lemma));
      await request(path, 401);
      await request(path, 404, { cookie: other });
      const audio = await request(path, 206, { cookie: learner, headers: { Range: "bytes=0-255" } });
      assert.equal(audio.headers.get("content-type"), "audio/mpeg");
      assert.match(audio.headers.get("content-range"), /^bytes 0-255\/\d+$/);
      const sample = new URL(`../backend/DailyEnglish.Api/Vocabulary/Media/${word.lemma}.mp3`, import.meta.url);
      assert.deepEqual(Buffer.from(await audio.arrayBuffer()), (await readFile(sample)).subarray(0, 256));
    }

    const payload = { wordId: exercise.wordId, exerciseId: exercise.exerciseId, answer };
    await send(answerPath, 404, payload, other);
    await send(answerPath, 400, { ...payload, answer: exercise.options.length ? "4" : "  " });
    const before = Date.now();
    const [result, duplicate] = await Promise.all([send(answerPath, 200, payload), send(answerPath, 200, payload)]);
    assert.deepEqual(duplicate, result);
    assert.equal(result.correct, !step.wrong);
    assert.equal(result.newMemoryStatus, step.status);
    assert.equal(result.awardedXp, index === 1 ? 10 : 0);
    assert.equal(result.answer, answer.trim().toLowerCase());
    assert.equal(result.correctAnswer, exercise.options.length ? answer : word.lemma);
    schedule(result, before, step.minutes);
    await send(answerPath, 409, { ...payload, answer: exercise.options.length ? String((Number(answer) + 1) % 4) : "another" });
    assert.deepEqual((await read(`/vocabulary/quiz/${quiz.id}`)).exercises[0].result, result);
    if (index === 0) {
      assert.equal((await list(`exam=${word.exam}&reviewMistakes=true&memoryStatus=learning`))[0].id, word.id);
      assert.deepEqual(await list(`exam=${word.exam}&source=${source}&due=true`), []);
      const { quiz: dueQuiz } = await start(word, "choose-word", source, { dueOnly: true, reviewMistakes: true });
      assert.deepEqual(dueQuiz.exercises, []);
    }
    latest = result;
  }
  const [saved] = await list(`exam=${word.exam}&source=${source}&reviewMistakes=true&memoryStatus=mastered`);
  assert.equal(saved.id, word.id);
  assert.equal(saved.correctCount, 5);
  assert.equal(saved.incorrectCount, 1);
  assert.equal(saved.dueAt, latest.dueAt);
  assert.equal(saved.isDue, false);
}

assert.equal((await stats()).totalXp - initial.totalXp, 20);
assert.equal((await stats()).masteredWords, 2);
const feed = (await read("/progress/activities?kind=vocabulary&pageSize=25")).items;
assert.equal(feed.length, 12);
assert.equal(feed.filter(activity => activity.correct === 1).length, 10);
assert.equal(feed.filter(activity => activity.exam === "ielts" && activity.title === "Kiểm tra từ IELTS").length, 6);
assert.equal(feed.reduce((xp, activity) => xp + activity.xp, 0), 20);
console.log("B8.2 passed: two private libraries, source/due/status filters, 10 quiz mode and exam combinations, audio, score, retry, schedule and history.");
