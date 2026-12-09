import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

const web = new URL(process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3095");
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.match(project ?? "", /^dailyenglish-(?:b12|ci)-[a-z0-9-]+$/, "Use an isolated Docker project.");
assert.ok(web.hostname === "localhost" && web.port && web.port !== "3000");
const compose = args => execFileSync("docker", ["compose", "-p", project, ...args], { encoding: "utf8", timeout: 20000 }).trim();
assert.equal(compose(["port", "web", "3000"]), `127.0.0.1:${web.port}`);
const sql = statement => compose(["exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
  "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", statement]);
const day = 86_400_000;

function uuid(value) {
  assert.match(value, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  return `'${value}'`;
}

async function request(path, expected, { cookie, body, key } = {}) {
  const method = body || key ? "POST" : "GET";
  const response = await fetch(new URL(path, web), {
    method, body: body && JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(20000),
    headers: { Origin: web.origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }),
      ...(key && { "Idempotency-Key": key }) },
  });
  if (response.status !== expected) assert.fail(`${method} ${path}: expected ${expected}, got ${response.status}: ${await response.text()}`);
  return response;
}

const api = (path, expected, options) => request(`/api/backend${path}`, expected, options);
const cookieFor = response => response.headers.get("set-cookie").split(";")[0];
async function register(displayName) {
  const credentials = { email: `b12-${randomUUID()}@example.test`, password: randomUUID() };
  const response = await api("/auth/register", 201, { body: { ...credentials, displayName } });
  const session = await response.json();
  return { id: session.userId, displayName, credentials, cookie: cookieFor(response) };
}
const self = await register("Tôi B12");
const newcomer = await register("Học viên B12 mới");
const others = await Promise.all(Array.from({ length: 10 }, (_, index) => register(`Học viên B12 ${index + 1}`)));
const [first, second, third, fourth, fifth, sixth] = others;
const get = (path, cookie = self.cookie) => api(path, 200, { cookie }).then(response => response.json());
const post = (path, body, expected = 200) => api(path, expected, { cookie: self.cookie, body }).then(response => response.json());
const board = (query = "", cookie = self.cookie) => get(`/leaderboard${query ? "?" + query : ""}`, cookie);
const entries = data => data.items.map(entry => [entry.rank, entry.displayName, entry.score]);

await api("/leaderboard", 401);
assert.equal((await request("/app/leaderboard", 307)).headers.get("location").includes("returnTo=%2Fapp%2Fleaderboard"), true);
const invalid = (await api("/leaderboard?metric=toeic&category=ielts-listening", 400, { cookie: self.cookie }));
assert.equal((await invalid.json()).code, "invalid_leaderboard_filter");
await api("/leaderboard?metric=improvement&period=all-time", 400, { cookie: self.cookie });
await api("/leaderboard?pageSize=51", 400, { cookie: self.cookie });
await api("/leaderboard?page=not-a-number", 400, { cookie: self.cookie });
await api("/leaderboard?metric=unsupported", 400, { cookie: self.cookie });
const empty = await board();
assert.equal(empty.total, 0);
assert.equal(empty.viewer, null);
assert.deepEqual(empty.items, []);

const monday = new Date(`${empty.window.startsOn}T00:00:00+07:00`);
const prior = new Date(+monday - 7 * day);
const next = new Date(+monday + 7 * day);
const before = new Date(+monday - 1000);
const asDate = instant => new Date(+instant + 7 * 3_600_000).toISOString().slice(0, 10);
assert.equal(new Date(`${empty.window.startsOn}T00:00:00Z`).getUTCDay(), 1);
assert.equal(empty.window.endsBefore, asDate(next));

// Exercise real award and mastery flows, then place fixture activity around the Monday boundary.
const [part5] = (await get("/practice-tests?exam=toeic&part=5")).filter(test => test.title.endsWith("Office Operations"));
const start = () => post("/attempts", { testId: part5.id, mode: "practice", targetCorrect: 3 }, 201);
const submit = (attempt, key) => api(`/attempts/${attempt.id}/submit`, 200, { cookie: self.cookie, key }).then(response => response.json());
const practice = await start();
for (const [index, answer] of ["A", "B", "C", "D"].entries()) {
  await post(`/attempts/${practice.id}/answers`, { questionId: practice.questions[index].id, answer,
    clientMutationId: randomUUID(), baseRevision: index });
}
sql(`UPDATE practice_attempts SET "StartedAt" = now() - interval '1 minute' WHERE "Id" = ${uuid(practice.id)}`);
const submitKey = randomUUID();
const [earned, retried] = await Promise.all([submit(practice, submitKey), submit(practice, submitKey)]);
assert.equal(earned.awardedXp, 25);
assert.deepEqual(retried, earned);
assert.equal(earned.toeicTotalScore, undefined);
const blank = await start();
await submit(blank, randomUUID());
const known = [];
for (const [i, lemma] of ["register", "revised"].entries())
  known.push(await post("/vocabulary/words", { exam: "toeic", lemma, sourceAttemptId: blank.id, sourceQuestionId: blank.questions[i].id }, 201));
async function review(word, answer = word.lemma) {
  const quiz = await post("/vocabulary/quiz", { exam: "toeic", sessionId: randomUUID(), mode: "rewrite", dueOnly: false }, 201);
  const { exerciseId } = quiz.exercises.find(exercise => exercise.wordId === word.id);
  return post("/vocabulary/quiz/answers", { exerciseId, wordId: word.id, answer });
}
const [recent, priorWord] = known;
for (let i = 0; i < 3; i++) await review(priorWord);
sql(`UPDATE word_exercises SET "AnsweredAt" = '${before.toISOString()}'
     WHERE "WordId" = ${uuid(priorWord.id)} AND "MemoryAfter" = 'mastered'`);
await review(priorWord, "wrong");
for (let i = 0; i < 3; i++) await review(priorWord);
for (let i = 0; i < 3; i++) await review(recent);
assert.equal((await get("/progress/summary")).masteredWords, 2);

function ledger(user, xp, at, kind = "word-new") {
  return `(${uuid(user.id)}, '${kind}', '${randomUUID()}', 'attempt', ${uuid(practice.id)}, ${uuid(practice.id)}, 'b12-test', '${at.toISOString()}', ${xp})`;
}
const adminId = sql(`SELECT "Id" FROM "AspNetUsers" WHERE "NormalizedEmail" = 'ADMIN@DAILYENGLISH.LOCAL'`);
const fixtures = [
  ...[100, 90, 90, 85, 80, 75, 70, 65, 60, 55].map((xp, index) => ledger(others[index], xp, monday)),
  ledger(second, 10, monday, "target-met"),
  ledger(first, 30, before), ledger(second, 50, prior), ledger(second, 7, new Date(+prior - 1000)),
  ledger(first, 900, next), ledger({ id: adminId }, 999, monday),
];
sql(`INSERT INTO xp_ledger ("UserId","Kind","EventKey","ActivityType","ActivityId","BusinessId","RuleVersion","OccurredAt","Xp")
     VALUES ${fixtures.join(", ")}`);

const current = await board();
assert.equal(current.total, 11);
assert.equal(current.items.length, 10);
assert.equal(current.viewer.rank, 11);
assert.equal(current.viewer.score, 45);
assert.equal(current.viewerPage, 2);
assert.deepEqual(current.items.slice(0, 3).map(entry => [entry.rank, entry.score]), [[1, 100], [1, 100], [3, 90]]);
assert.deepEqual(Object.keys(current.items[0]).sort(), ["displayName", "isYou", "rank", "score"]);
assert.deepEqual(current.podium, current.items.slice(0, 3));
assert.deepEqual((await board("pageSize=1&page=2")).items, [current.items[1]]);
assert.deepEqual((await board("page=2")).items, [current.viewer]);
assert.deepEqual((await board("page=4")).items, []);
assert.equal((await board("page=4")).viewerPage, 2);
assert.equal((await board(`userId=${self.id}`, newcomer.cookie)).viewer, null);
const last = await board("period=last");
assert.deepEqual(last.window, { startsOn: asDate(prior), endsBefore: asDate(monday) });
assert.deepEqual(entries(last), [[1, second.displayName, 50], [2, first.displayName, 30]]);
const lifetime = await board("period=all-time");
assert.deepEqual(entries(lifetime).slice(0, 2), [[1, second.displayName, 157], [2, first.displayName, 130]]);
assert.deepEqual(lifetime.window, { startsOn: null, endsBefore: null });
assert.equal((await get("/progress/home")).weeklyXpRank, 11);
assert.equal((await get("/progress/summary")).totalXp, 45);
assert.match(await (await request("/", 200, { cookie: self.cookie })).text(), /Hạng XP tuần #11/u);
assert.doesNotMatch(await (await request("/", 200)).text(), /Hạng XP tuần #11/u);
assert.deepEqual((await board("metric=targets")).items.map(row => row.score), [1, 1]);
assert.equal((await board("metric=mastered")).viewer.score, 1);
assert.equal((await board("metric=mastered&period=last")).viewer.score, 1);

// Store historical scores in the same result columns and scoring versions used by B6.
const formats = {
  full: ["toeic-full-asahi-v1", "ToeicTotalScore", 200, "t.exam = 'toeic' AND t.part = 0"],
  listening: ["toeic-listening-asahi-v1", "ListeningScore", 100, "t.exam = 'toeic' AND t.part = 0"],
  reading: ["toeic-reading-asahi-v1", "ReadingScore", 100, "t.exam = 'toeic' AND t.part = 0"],
  academic: ["ielts-academic-reading-idp-v1", "ReadingBand", 40, "t.exam = 'ielts' AND t.part = 0 AND t.track = 'academic'"],
  general: ["ielts-general-reading-idp-v1", "ReadingBand", 40, "t.exam = 'ielts' AND t.part = 0 AND t.track = 'general'"],
  ieltsListening: ["ielts-listening-idp-v1", "ListeningBand", 40, "t.exam = 'ielts' AND t.part = 0 AND t.skill = 'listening'"],
};
const scores = [
  [first, "full", 590, new Date(+prior - day)], [first, "full", 600, before], [first, "full", 700, monday],
  [first, "full", 690, monday], [second, "full", 650, prior], [second, "full", 750, monday],
  [third, "full", 800, monday], [fourth, "full", 750, before], [fourth, "full", 700, monday],
  [fifth, "full", 990, monday, "too-fast"], [sixth, "full", null, monday],
  [first, "listening", 430, monday], [second, "reading", 435, monday],
  [first, "academic", 6.5, before], [first, "academic", 7.5, monday],
  [second, "general", 8.5, monday], [third, "ieltsListening", 8, monday],
];
sql(scores.map(([user, format, score, at, eligibility = "eligible"]) => {
  const [version, field, total, predicate] = formats[format];
  const id = uuid(randomUUID());
  const time = `'${at.toISOString()}'::timestamptz`;
  return `INSERT INTO practice_attempts ("Id","UserId","TestVersionId","Mode","TargetCorrect","StartedAt","Revision","SubmittedAt","ScoreVersion")
      SELECT ${id}, ${uuid(user.id)}, v.id, 'practice', 1, ${time} - interval '10 minutes', 1, ${time}, '${version}'
      FROM practice_test_versions v JOIN practice_tests t ON t.id = v.practice_test_id WHERE ${predicate} ORDER BY v.id LIMIT 1;
    INSERT INTO practice_attempt_results ("AttemptId","CorrectCount","TotalCount","AwardedXp","SubmittedAt","TargetMet","XpEligibility","${field}")
      VALUES (${id}, ${Math.ceil(total * .75)}, ${total}, 0, ${time}, false, '${eligibility}', ${score});`;
}).join("\n"));

const toeic = await board("metric=toeic");
assert.deepEqual(entries(toeic).slice(0, 3), [[1, third.displayName, 800], [2, second.displayName, 750], [3, toeic.items[2].displayName, 700]]);
assert.deepEqual(toeic.items.slice(2).map(row => row.displayName).sort(), [first.displayName, fourth.displayName].sort());
assert.equal(toeic.viewer, null);
assert.deepEqual(entries(await board("metric=toeic&category=toeic-listening")), [[1, first.displayName, 430]]);
assert.deepEqual(entries(await board("metric=toeic&category=toeic-reading")), [[1, second.displayName, 435]]);
assert.deepEqual(entries(await board("metric=ielts")), [[1, first.displayName, 7.5]]);
assert.deepEqual(entries(await board("metric=ielts&category=ielts-general-reading")), [[1, second.displayName, 8.5]]);
assert.deepEqual(entries(await board("metric=ielts&category=ielts-listening")), [[1, third.displayName, 8]]);
const improvements = await board("metric=improvement");
assert.deepEqual(improvements.items.map(row => [row.rank, row.score]), [[1, 100], [1, 100]]);
assert.deepEqual(entries(await board("metric=improvement&period=last")), [[1, first.displayName, 10]]);
assert.deepEqual(entries(await board("metric=improvement&category=ielts-academic-reading")), [[1, first.displayName, 1]]);
assert.equal((await board("metric=improvement&category=ielts-listening")).total, 0);

const browserRunner = process.env.DAILYENGLISH_TEST_PLAYWRIGHT;
if (browserRunner) {
  const { chromium } = await import(pathToFileURL(browserRunner).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(12000);
    const visit = path => page.goto(new URL(path, web).href);
    const visible = locator => locator.waitFor({ state: "visible" });
    await visit("/app/leaderboard");
    await page.getByRole("textbox", { name: "Email", exact: true }).fill(self.credentials.email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(self.credentials.password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    const own = page.getByRole("region", { name: "Thứ hạng của bạn" });
    await visible(own.getByText("#11", { exact: true }));
    const rankings = page.getByRole("table", { name: "Xếp hạng XP" });
    assert.deepEqual(await rankings.locator("tbody td:first-child").allTextContents().then(values => values.slice(0, 3)), ["#1", "#1", "#3"]);
    await own.getByRole("link", { name: "Đến trang của bạn" }).click();
    await visible(rankings.getByRole("rowheader", { name: /Tôi B12/ }));
    await page.reload();
    await visible(rankings.getByRole("rowheader", { name: /Tôi B12/ }));
    await page.getByLabel("Kỳ xếp hạng").selectOption("last");
    await visible(own.getByText("Bạn chưa có kết quả đủ điều kiện trong kỳ này."));
    await visible(rankings.getByRole("rowheader", { name: second.displayName, exact: true }));
    await page.getByLabel("Kỳ xếp hạng").selectOption("all-time");
    await visible(rankings.getByRole("cell", { name: "157 XP", exact: true }));
    await page.getByRole("link", { name: "IELTS", exact: true }).click();
    await page.getByLabel("Phạm vi điểm").selectOption("ielts-listening");
    await visible(page.getByRole("cell", { name: "8,0 band", exact: true }));
    await page.getByRole("link", { name: "Mức cải thiện", exact: true }).click();
    await visible(page.getByText("Chưa có dữ liệu xếp hạng trong kỳ này."));
    await page.getByLabel("Phạm vi điểm").selectOption("ielts-academic-reading");
    await visible(page.getByRole("cell", { name: "+1,0 band", exact: true }));
    await page.setViewportSize({ width: 390, height: 844 });
    const box = await page.getByRole("table", { name: "Xếp hạng Mức cải thiện" }).boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 390);
    console.log("Browser passed: ties, own page, filters, reload and mobile.");
  } finally {
    await browser.close();
  }
}

console.log("B12 passed: six metrics, ties, hidden identifiers, score categories, first mastery, weekly boundaries, lifetime XP and rank outside page one.");
