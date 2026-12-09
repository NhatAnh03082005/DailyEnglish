import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";

const web = new URL(process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3092");
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.match(project ?? "", /^dailyenglish-(?:b102|ci)-[a-z0-9-]+$/, "Use an isolated Docker project.");
assert.ok(web.hostname === "localhost" && web.port && web.port !== "3000");
const compose = (args) => execFileSync("docker", ["compose", "-p", project, ...args], { encoding: "utf8", timeout: 20000 }).trim();
assert.equal(compose(["port", "web", "3000"]), `127.0.0.1:${web.port}`);
const sql = (statement) => compose(["exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
  "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", statement]);
function uuid(id) {
  assert.match(id, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  return `'${id}'`;
}

async function request(path, expected, { cookie, body, origin = web.origin, method = body ? "POST" : "GET", key } = {}) {
  const response = await fetch(new URL(path, web), {
    method, headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }),
      ...(key && { "Idempotency-Key": key }) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000), redirect: "manual",
  });
  if (response.status !== expected) assert.fail(`${method} ${path}: expected ${expected}, got ${response.status}: ${await response.text()}`);
  return response;
}
const api = (path, expected, options) => request(`/api/backend${path}`, expected, options);
const cookieFor = response => response.headers.get("set-cookie").split(";")[0];
const credentials = { email: `b102-${randomUUID()}@example.test`, password: randomUUID() };
const first = await api("/auth/register", 201, { body: { ...credentials, displayName: "Học viên đầu" } });
const user = await first.json();
let cookie = cookieFor(first);
const otherResponse = await api("/auth/register", 201, { body: { ...credentials, email: `other-${credentials.email}`, displayName: "Học viên thứ hai" } });
const otherUser = await otherResponse.json();
const other = cookieFor(otherResponse);
const get = (path, session = cookie) => api(path, 200, { cookie: session }).then(response => response.json());
const update = (path, body, expected = 200, options) => api(path, expected, { method: "PUT", cookie, body, ...options }).then(response => response.json());
const post = (path, body, expected = 200) => api(path, expected, { cookie, body }).then(response => response.json());
const goalPath = "/account/goals";
const profilePath = "/account/profile";
const progressPath = "/progress/summary";

await api(profilePath, 401);
await api(goalPath, 401, { method: "PUT", body: { goals: [] } });
await api(`${profilePath}/${otherUser.userId}`, 404, { cookie });
assert.equal((await get(progressPath)).streakDays, 0);
assert.deepEqual((await get(progressPath)).bestScores, { toeicTotal: null, toeicListening: null, toeicReading: null, ieltsReading: null, ieltsListening: null });
const displayName = "Nguyễn Hải An";
await update(profilePath, { displayName }, 403, { origin: "http://other.example.test" });
const invalidName = await update(profilePath, { displayName: "  " }, 400);
assert.ok(invalidName.fieldErrors.displayName.length);
assert.deepEqual(await update(profilePath, { displayName: `  ${displayName}  `, userId: otherUser.userId, role: "admin" }), { displayName });
assert.equal((await get("/auth/session")).role, "learner");
assert.deepEqual(await get(profilePath, other), { displayName: otherUser.displayName });

const { today, goals: emptyGoals } = await get(goalPath);
assert.deepEqual(emptyGoals, []);
const day = 86_400_000;
const todayShape = new Date(`${today}T00:00:00Z`);
const dateAt = offset => new Date(+todayShape + offset * day).toISOString().slice(0, 10);
const toeicGoal = { exam: "toeic", target: 805, deadline: dateAt(10) };
const ieltsGoal = { exam: "ielts", target: 6.5, deadline: dateAt(20) };
const invalidGoal = await update(goalPath, { goals: [toeicGoal, { ...ieltsGoal, target: 6.3, deadline: dateAt(-1) }] }, 400);
assert.ok(invalidGoal.fieldErrors["ielts.target"].length && invalidGoal.fieldErrors["ielts.deadline"].length);
assert.deepEqual((await get(goalPath)).goals, []);
assert.equal((await update(goalPath, { goals: [toeicGoal, toeicGoal] }, 400)).code, "invalid_fields");
await Promise.all([update(goalPath, { goals: [toeicGoal] }), update(goalPath, { goals: [ieltsGoal] })]);
assert.deepEqual((await get(goalPath)).goals, [toeicGoal, ieltsGoal]);
assert.deepEqual((await get(goalPath, other)).goals, []);

const media = new URL("../backend/DailyEnglish.Api/Catalog/Media/", import.meta.url);
const fixture = async path => JSON.parse(await readFile(new URL(path, media), "utf8"));
const correctAnswers = groups => groups.flatMap(group => group.questions.map(question => question.correct ?? question.accepted[0]));
const toeicKeys = correctAnswers(await fixture("Listening/toeic-full-listening.json"));
const ieltsKeys = correctAnswers((await fixture("IeltsReading/samples.json")).find(x => x.track === "academic").sections);
const short = (await get("/practice-tests?exam=toeic&part=5")).find(x => x.title.endsWith("Office Operations"));
const [full] = await get("/practice-tests?exam=toeic&scope=full");
const [academic] = await get("/practice-tests?exam=ielts&skill=reading&track=academic");

async function complete(test, answers) {
  const attempt = await post("/attempts", { testId: test.id, selection: test.selection, targetCorrect: 1, mode: "practice" }, 201);
  for (const [index, answer] of answers.entries()) await post(`/attempts/${attempt.id}/answers`, {
    questionId: attempt.questions[index].id, answer, baseRevision: index, clientMutationId: randomUUID(),
  });
  const response = await api(`/attempts/${attempt.id}/submit`, 200, { cookie, method: "POST", key: randomUUID() });
  return { attempt, result: await response.json() };
}

const { attempt: blank } = await complete(short, []);
assert.equal((await get(progressPath)).streakDays, 0);
const { attempt: oldAttempt } = await complete(short, ["A"]);
const { attempt: toeicAttempt, result: toeicResult } = await complete(full, toeicKeys.slice(0, 2));
const { result: ieltsResult } = await complete(academic, ieltsKeys.slice(0, 27));
assert.equal(toeicResult.toeicTotalScore, 20);
assert.equal(ieltsResult.readingBand, 6.5);

// Place real submitted attempts at day/week edges without waiting for a new day.
const todayStart = new Date(`${today}T00:00:00+07:00`);
const dayIndex = (todayShape.getUTCDay() + 6) % 7;
const priorWeek = new Date(+todayStart - (dayIndex + 7) * day);
const lastMinuteYesterday = new Date(+todayStart - 60_000);
function backdate(attempt, time) {
  sql(`UPDATE practice_attempts SET "SubmittedAt" = '${time.toISOString()}', "StartedAt" = '${time.toISOString()}'::timestamptz - interval '10 minutes' WHERE "Id" = ${uuid(attempt.id)};
       UPDATE practice_attempt_results SET "SubmittedAt" = '${time.toISOString()}' WHERE "AttemptId" = ${uuid(attempt.id)};`);
}
backdate(oldAttempt, priorWeek);
backdate(toeicAttempt, lastMinuteYesterday);

const word = await post("/vocabulary/words", { exam: "toeic", lemma: "register", sourceAttemptId: blank.id, sourceQuestionId: blank.questions[0].id }, 201);
const quiz = await post("/vocabulary/quiz", { exam: "toeic", mode: "rewrite", sessionId: randomUUID(), dueOnly: false }, 201);
await post("/vocabulary/quiz/answers", { exerciseId: quiz.exercises[0].exerciseId, wordId: word.id, answer: word.lemma });
const summary = await get(progressPath);
assert.equal(summary.completedAttempts, 4);
assert.equal(summary.savedWords, 1);
assert.equal(summary.masteredWords, 0);
assert.equal(summary.totalXp, 10);
assert.equal(summary.weeklyXp, 10);
assert.equal(summary.weeklyActivities, dayIndex === 0 ? 2 : 3);
assert.equal(summary.streakDays, 2);
assert.equal(summary.bestScores.toeicTotal, 20);
assert.equal(summary.bestScores.ieltsReading, 6.5);
assert.deepEqual(summary.goals, [
  { ...toeicGoal, best: 20, status: "active" },
  { ...ieltsGoal, best: 6.5, status: "achieved" },
]);

// When a deadline passes, scores after local midnight do not fulfill that goal.
sql(`UPDATE learner_goals SET "Deadline" = '${dateAt(-1)}' WHERE "UserId" = ${uuid(user.userId)};`);
const expired = await get(progressPath);
assert.equal(expired.bestScores.ieltsReading, 6.5);
assert.deepEqual(expired.goals, [
  { ...toeicGoal, deadline: dateAt(-1), best: 20, status: "expired" },
  { ...ieltsGoal, deadline: dateAt(-1), best: null, status: "expired" },
]);
await update(goalPath, { goals: [ieltsGoal] });
const persistedGoals = [{ ...toeicGoal, deadline: dateAt(-1) }, ieltsGoal];
assert.deepEqual((await get(goalPath)).goals, persistedGoals);

await api("/auth/logout", 204, { cookie, method: "POST" });
await api(profilePath, 401, { cookie });
const loggedIn = await api("/auth/login", 200, { body: credentials });
cookie = cookieFor(loggedIn);
assert.equal((await loggedIn.json()).displayName, displayName);
assert.deepEqual(await get(profilePath), { displayName });
assert.deepEqual((await get(goalPath)).goals, persistedGoals);
const activity = (await get("/progress/activities?pageSize=20")).items;
assert.equal(activity.length, 5);
assert.equal(activity.reduce((sum, row) => sum + row.xp, 0), (await get(progressPath)).totalXp);
const otherSummary = await get(progressPath, other);
assert.equal(otherSummary.totalXp + otherSummary.streakDays, 0);
assert.deepEqual(otherSummary.goals, []);
const page = await request("/app/progress", 200, { cookie });
assert.match(await page.text(), /Nguyễn Hải An/u);
console.log("B10.2 passed: profile, two dated goals, score history, Vietnam day/week boundaries, permissions, reload and new session.");
