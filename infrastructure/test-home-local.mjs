import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const web = new URL(process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3093");
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.match(project ?? "", /^dailyenglish-(?:b103|ci)-[a-z0-9-]+$/, "Use an isolated Docker project.");
assert.ok(web.hostname === "localhost" && web.port && web.port !== "3000");
const compose = args => execFileSync("docker", ["compose", "-p", project, ...args], { encoding: "utf8", timeout: 20000 }).trim();
assert.equal(compose(["port", "web", "3000"]), `127.0.0.1:${web.port}`);

async function request(path, expected, { cookie, body, method = body ? "POST" : "GET", key } = {}) {
  const response = await fetch(new URL(path, web), {
    method, headers: { Origin: web.origin, ...(cookie && { Cookie: cookie }), ...(key && { "Idempotency-Key": key }),
      ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000), redirect: "manual",
  });
  if (response.status !== expected) assert.fail(`${method} ${path}: expected ${expected}, got ${response.status}: ${await response.text()}`);
  return response;
}

const api = (path, expected, options) => request(`/api/backend${path}`, expected, options);
const cookieFor = response => response.headers.get("set-cookie").split(";")[0];
const home = async cookie => {
  const response = await request("/", 200, { cookie });
  assert.match(response.headers.get("cache-control"), /no-store/);
  const html = await response.text();
  const app = html.split('<div id="app">')[1]?.split('<div id="modal-root">')[0];
  assert.ok(app, "Expected the home markup in the initial HTML.");
  return app;
};
const stats = async cookie => {
  const response = await api("/progress/home", 200, { cookie });
  assert.match(response.headers.get("cache-control"), /no-store/);
  return response.json();
};

function assertGuest(html) {
  assert.match(html, /Học&nbsp;.*mỗi&nbsp;.*ngày\./u);
  assert.match(html, /href="\/login\?returnTo=%2F">Đăng nhập/u);
  assert.match(html, /href="\/register\?returnTo=%2F">Đăng ký/u);
  assert.doesNotMatch(html, /home-continue|top-stat|score-toeic|user-popover|Học viên B10|Top 18|ETS 2024 · Test 03/u);
}

assertGuest(await home());
await api("/progress/home", 401);
const gated = await request("/app/practice", 307);
assert.equal(new URL(gated.headers.get("location"), web).searchParams.get("returnTo"), "/app/practice");

async function register(displayName) {
  const credentials = { email: `b103-${randomUUID()}@example.test`, password: randomUUID() };
  const response = await api("/auth/register", 201, { body: { ...credentials, displayName } });
  return { credentials, cookie: cookieFor(response) };
}
const fresh = await register("Học viên B10 mới");
const experienced = await register("Học viên B10 đã học");
let cookie = experienced.cookie;
const get = path => api(path, 200, { cookie }).then(response => response.json());
const post = (path, body, expected = 200) => api(path, expected, { cookie, body }).then(response => response.json());
const empty = await stats(fresh.cookie);
assert.equal(empty.summary.totalXp + empty.summary.streakDays + empty.dueWords, 0);
assert.deepEqual(empty.summary.goals, []);
assert.deepEqual(empty.activeAttempts, []);
const newPage = await home(fresh.cookie);
assert.match(newPage, /Chào Học viên B10 mới/u);
assert.match(newPage, /Chưa đặt mục tiêu.*Chưa đặt mục tiêu/su);
assert.match(newPage, /Bạn chưa có bài đang làm\./u);
assert.doesNotMatch(newPage, /\/app\/attempts\/|Đăng nhập|#18/u);

const dueDate = new Date(Date.parse(`${empty.summary.today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10);
await api("/account/goals", 200, { cookie, method: "PUT", body: { goals: [
  { exam: "toeic", target: 850, deadline: dueDate },
  { exam: "ielts", target: 6.5, deadline: dueDate },
] } });

const start = (test, mode = "practice") => post("/attempts", { testId: test.id, selection: test.selection, targetCorrect: 1, mode }, 201);
const answer = (attempt, position, value) => post(`/attempts/${attempt.id}/answers`, {
  questionId: attempt.questions[position].id, answer: value, baseRevision: position, clientMutationId: randomUUID(),
});
const submit = attempt => api(`/attempts/${attempt.id}/submit`, 200, { cookie, method: "POST", key: randomUUID() }).then(response => response.json());

const part5 = (await get("/practice-tests?exam=toeic&part=5")).find(test => test.title.endsWith("Office Operations"));
const wordSource = await start(part5);
await submit(wordSource);
const source = (position, lemma) => post("/vocabulary/words", {
  exam: "toeic", sourceAttemptId: wordSource.id, sourceQuestionId: wordSource.questions[position].id, lemma,
}, 201);
await source(0, "register");
const quiz = await post("/vocabulary/quiz", { exam: "toeic", sessionId: randomUUID(), mode: "rewrite", dueOnly: false }, 201);
const exercise = quiz.exercises[0];
await post("/vocabulary/quiz/answers", { exerciseId: exercise.exerciseId, wordId: exercise.wordId, answer: "register" });
await source(1, "revised");

const [academic] = await get("/practice-tests?exam=ielts&skill=reading&track=academic");
const readingFinished = await start(academic);
const readingSample = JSON.parse(await readFile(new URL("../backend/DailyEnglish.Api/Catalog/Media/IeltsReading/samples.json", import.meta.url), "utf8"));
const keys = readingSample.find(sample => sample.track === "academic").sections.flatMap(section =>
  section.questions.map(question => question.correct ?? question.accepted[0]));
for (const [i, value] of keys.slice(0, 27).entries()) await answer(readingFinished, i, value);
assert.equal((await submit(readingFinished)).readingBand, 6.5);
const expired = await start(academic, "simulation");
assert.match(expired.id, /^[a-f0-9-]{36}$/);
compose(["exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1", "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c",
  `UPDATE practice_attempts SET "ExpiresAt" = NOW() - INTERVAL '1 second' WHERE "Id" = '${expired.id}'`]);

const reading = await start(part5);
await answer(reading, 0, "B");
const [toeicListeningTest] = await get("/practice-tests?exam=toeic&scope=skill&skill=listening");
const toeicListening = await start(toeicListeningTest);
const [listeningTest] = await get("/practice-tests?exam=ielts&skill=listening");
const listening = await start(listeningTest, "simulation");
const readingHref = `/app/attempts/${reading.id}/reading?source=api`;
const listeningHref = `/app/attempts/${listening.id}/listening?source=api`;
const toeicListeningHref = `/app/attempts/${toeicListening.id}/listening?source=api`;
const afterStudy = await stats(cookie);
assert.ok(afterStudy.summary.totalXp >= 10);
assert.equal(afterStudy.summary.streakDays, 1);
assert.equal(afterStudy.summary.savedWords, 2);
assert.equal(afterStudy.dueWords, 1);
assert.equal(afterStudy.summary.goals.find(goal => goal.exam === "ielts").status, "achieved");
assert.deepEqual(afterStudy.activeAttempts.map(attempt => attempt.id), [listening.id, toeicListening.id, reading.id]);
assert.equal(afterStudy.activeAttempts[1].selection.skill, "listening");
assert.equal(afterStudy.activeAttempts[2].answeredQuestions, 1);
assert.equal(afterStudy.activeAttempts[2].totalQuestions, 5);
assert.deepEqual((await get(`/attempts/${reading.id}`)).answers, [{ questionId: reading.questions[0].id, answer: "B" }]);
await api(`/attempts/${reading.id}`, 404, { cookie: fresh.cookie });

function assertPersonal(html) {
  assert.match(html, /Chào Học viên B10 đã học/u);
  assert.match(html, /850 điểm/u);
  assert.match(html, /6\.5 band/u);
  assert.match(html, /Đã đạt/u);
  assert.match(html, /Ôn 1 từ đến hạn/u);
  assert.match(html, /Đã lưu 1\/5 câu/u);
  assert.match(html, new RegExp(`<span>${afterStudy.summary.totalXp.toLocaleString("vi-VN")} XP</span>`, "u"));
  for (const href of [readingHref, listeningHref, toeicListeningHref]) assert.ok(html.includes(`href="${href}"`));
  assert.ok(!html.includes(expired.id) && !html.includes(readingFinished.id) && !html.includes(wordSource.id));
}

assertPersonal(await home(cookie));
assertGuest(await home());
assert.equal(await home(fresh.cookie), newPage);
await request(readingHref, 200, { cookie });
await request(listeningHref, 200, { cookie });

await api("/auth/logout", 204, { cookie, method: "POST" });
assertGuest(await home(cookie));
cookie = cookieFor(await api("/auth/login", 200, { body: experienced.credentials }));
assertPersonal(await home(cookie));

const browserRunner = process.env.DAILYENGLISH_TEST_PLAYWRIGHT;
if (browserRunner) {
  const { chromium } = await import(pathToFileURL(browserRunner).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(12000);
    const open = path => page.goto(new URL(path, web).href);
    const visible = locator => locator.waitFor({ state: "visible" });
    async function signIn(account) {
      await page.getByRole("link", { name: "Đăng nhập", exact: true }).click();
      await page.getByRole("textbox", { name: "Email", exact: true }).fill(account.credentials.email);
      await page.getByLabel("Mật khẩu", { exact: true }).fill(account.credentials.password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await visible(page.getByRole("button", { name: "Mở menu tài khoản" }));
      await visible(page.locator(".scroll-hero h1.in-view"));
    }

    await open("/");
    await visible(page.getByRole("link", { name: "Đăng ký" }));
    assert.equal(await page.locator(".continue-section").count(), 0);
    await signIn(fresh);
    await visible(page.getByText("Bạn chưa có bài đang làm."));
    await page.getByRole("button", { name: "Mở menu tài khoản" }).click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await visible(page.getByRole("link", { name: "Đăng nhập", exact: true }));
    await signIn(experienced);
    await visible(page.locator(".hero-actions-new").getByRole("link", { name: "Ôn 1 từ đến hạn" }));
    await page.reload();
    const resume = page.getByRole("link", { name: `Tiếp tục ${reading.test.title}`, exact: true });
    await resume.click();
    await page.waitForURL(new URL(readingHref, web).href);
    await visible(page.getByText(reading.questions[0].prompt, { exact: true }));
    const restored = page.locator('.answers button[aria-pressed="true"] .answer-key');
    await visible(restored);
    assert.equal(await restored.textContent(), "B");
    await open("/");
    await page.getByRole("link", { name: `Tiếp tục ${listening.test.title}`, exact: true }).click();
    await page.waitForURL(new URL(listeningHref, web).href);
    await visible(page.getByLabel("Audio bài nghe"));
    await page.setViewportSize({ width: 390, height: 844 });
    await open("/");
    await visible(resume);
    const box = await resume.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 390);
    console.log("Browser passed: public home, new and experienced learners, logout, reload and resume links.");
  } finally {
    await browser.close();
  }
}
console.log("B10.3 passed: guest, new and experienced accounts, real progress, owner-only resume, expiry and new session.");
