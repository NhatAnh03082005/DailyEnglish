import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";

async function request(path, expectedStatus, { cookie, body, method = body ? "POST" : "GET", headers } = {}) {
  const response = await fetch(`${origin}/api/backend${path}`, {
    method,
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, expectedStatus, `${method} ${path}`);
  return response;
}

async function register() {
  const response = await request("/auth/register", 201, {
    body: { email: `listening-${randomUUID()}@example.test`, displayName: "Kiểm thử TOEIC Listening", password: randomUUID() },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([register(), register()]);
const samples = [
  { part: 1, title: "Packing Supplies", choices: 4, answers: ["B"], transcript: /stacking cardboard boxes/ },
  { part: 2, title: "Staff Briefing", choices: 3, answers: ["A"], transcript: /Where will the staff briefing/ },
  { part: 3, title: "Cafe Delivery", choices: 4, answers: ["B", "D", "B"], transcript: /Speaker 2:.*bridge is closed/ },
  { part: 4, title: "Station Announcement", choices: 4, answers: ["C", "A", "A"], transcript: /depart from platform six/ },
];
let firstClip;
let awardedXp = 0;
for (const { part, title, answers, choices, transcript } of samples) {
  const catalogPath = `/practice-tests?exam=toeic&part=${part}`;
  await request(catalogPath, 401);
  const catalog = async () => (await request(catalogPath, 200, { cookie })).json();
  const tests = await catalog();
  assert.ok(tests.every(test => test.part === part && test.exam === "toeic"));
  const sample = tests.find(test => test.title === `TOEIC Part ${part} · ${title}`);
  assert.equal(sample.status, "new");
  assert.equal(sample.questionCount, answers.length);

  const mode = part === 1 ? "simulation" : "practice";
  const body = { testId: sample.id, targetCorrect: 1, mode, timeLimitMinutes: null };
  const attempt = await (await request("/attempts", 201, { cookie, body })).json();
  assert.equal(attempt.test.part, part);
  assert.equal(attempt.targetCorrect, 1);
  if (mode === "simulation") {
    assert.equal(Date.parse(attempt.expiresAt) - Date.parse(attempt.startedAt), sample.suggestedMinutes * 60000);
  } else assert.equal(attempt.expiresAt, null);
  const { id: clip, hasImage } = attempt.questions[0].listening;
  assert.equal(hasImage, part === 1);
  for (const question of attempt.questions) {
    assert.equal(question.listening.id, clip);
    assert.deepEqual(Object.keys(question.listening).sort(), ["hasImage", "id"]);
    assert.equal(question.options.length, choices);
    assert.ok(question.options.every(option => part <= 2 ? option.text === "" : option.text.length > 0));
    assert.ok(!("correctLabel" in question) && !("explanation" in question));
  }
  const path = `/attempts/${attempt.id}`;
  const audio = `${path}/media/${clip}/audio`;
  await request(audio, 401);
  await request(audio, 404, { cookie: other });
  await request(path + "/transcripts", 409, { cookie });
  await request(path + "/result", 409, { cookie });
  if (firstClip) await request(`${path}/media/${firstClip}/audio`, 404, { cookie });
  firstClip ??= clip;

  const partial = await request(audio, 206, { cookie, headers: { Range: "bytes=0-255" } });
  assert.equal(partial.headers.get("content-type"), "audio/mpeg");
  assert.equal(partial.headers.get("accept-ranges"), "bytes");
  assert.match(partial.headers.get("content-range"), /^bytes 0-255\/\d+$/);
  const mp3 = Buffer.from(await partial.arrayBuffer());
  assert.equal(mp3.length, 256);
  assert.ok(mp3.subarray(0, 3).toString() === "ID3" || (mp3[0] === 0xff && (mp3[1] & 0xe0) === 0xe0));
  const full = await request(audio, 200, { cookie });
  assert.ok((await full.arrayBuffer()).byteLength >= 10_000);
  const image = `${path}/media/${clip}/image`;
  if (hasImage) {
    const photo = await request(image, 200, { cookie });
    assert.equal(photo.headers.get("content-type"), "image/png");
    assert.equal(Buffer.from(await photo.arrayBuffer()).subarray(1, 4).toString(), "PNG");
  } else await request(image, 404, { cookie });

  const mutation = (index, answer) => ({ questionId: attempt.questions[index].id, answer, baseRevision: index, clientMutationId: randomUUID() });
  if (part === 2) await request(path + "/answers", 400, { cookie, body: mutation(0, "D") });
  for (const [index, answer] of answers.entries()) await request(path + "/answers", 200, { cookie, body: mutation(index, answer) });
  const snapshot = await (await request(path, 200, { cookie })).json();
  assert.deepEqual(snapshot.questions, attempt.questions);
  assert.deepEqual(snapshot.answers.map(answer => answer.answer).sort(), answers.toSorted());
  assert.equal((await catalog()).find(test => test.id === sample.id).activeAttemptId, attempt.id);

  const submit = { cookie, method: "POST", headers: { "Idempotency-Key": randomUUID() } };
  const result = await (await request(path + "/submit", 200, submit)).json();
  assert.equal(result.correctCount, part <= 2 ? 1 : 2);
  assert.equal(result.totalCount, answers.length);
  assert.equal(result.targetMet, true);
  awardedXp += result.awardedXp;
  assert.deepEqual(await (await request(path + "/submit", 200, submit)).json(), result);
  assert.deepEqual(await (await request(path + "/result", 200, { cookie })).json(), result);
  await request(path + "/transcripts", 404, { cookie: other });
  const [review] = await (await request(path + "/transcripts", 200, { cookie })).json();
  assert.equal(review.clipId, clip);
  assert.deepEqual(review.questionOrders, answers.map((_, index) => index + 1));
  assert.match(review.lines.join("\n"), transcript);
  const mistakes = await (await request(path + "/mistakes", 200, { cookie })).json();
  assert.equal(mistakes.length, answers.length - result.correctCount);
  assert.equal((await catalog()).find(test => test.id === sample.id).latestAttemptId, attempt.id);
  console.log(`Part ${part}: audio, authorization, transcript, submit and score ${result.correctCount}/${result.totalCount} passed.`);
}

const progress = await (await request("/progress/summary", 200, { cookie })).json();
assert.equal(progress.completedAttempts, 4);
assert.equal(progress.totalXp, awardedXp);
