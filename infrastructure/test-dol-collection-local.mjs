import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN;
const sourceUrl = process.env.DAILYENGLISH_TEST_DOL_COLLECTION;
assert.ok(origin && sourceUrl, "Use an isolated Docker instance and specify a permitted DOL collection URL.");
const jobs = "/admin/etl/jobs";
async function call(path, status, { cookie, body, method = body ? "POST" : "GET", headers } = {}) {
  const response = await fetch(origin + "/api/backend" + path, { method, signal: AbortSignal.timeout(65000),
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }),
      ...(body && { "Content-Type": "application/json" }), ...headers }, body: body && JSON.stringify(body) });
  assert.equal(response.status, status, `${method} ${path}`);
  return response;
}
const json = (...args) => call(...args).then(response => response.json());
async function login(name) {
  const response = await call("/auth/login", 200, { body: { email: `${name}@dailyenglish.local`,
    password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only" } });
  return response.headers.get("set-cookie").split(";")[0];
}
const admin = await login("admin");
const learner = await login("learner-a");
const request = { fixture: "dol-url-collection", sourceUrl };
await call(jobs, 403, { cookie: learner, body: request });
const driver = process.env.DAILYENGLISH_TEST_PLAYWRIGHT;
async function inBrowser(cookie, exercise) {
  const { chromium } = await import(pathToFileURL(driver).href);
  const browser = await chromium.launch({ channel: process.env.DAILYENGLISH_TEST_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    const separator = cookie.indexOf("=");
    await page.context().addCookies([{ name: cookie.slice(0, separator), value: cookie.slice(separator + 1), url: origin }]);
    return await exercise(page);
  } finally { await browser.close(); }
}
const parent = driver
  ? await (async () => {
    const previous = new Set((await json(jobs, 200, { cookie: admin })).map(job => job.id));
    await inBrowser(admin, async page => {
      const ready = page.waitForResponse(response => response.url().endsWith("/admin/etl/jobs/review-summary") && response.ok());
      await page.goto(origin + "/admin/etl");
      await ready;
      await page.getByRole("combobox", { name: "Nguồn dữ liệu", exact: true }).selectOption("dol-url-collection");
      await page.getByRole("textbox", { name: /URL bộ đề IELTS/ }).fill(sourceUrl);
      await page.getByRole("button", { name: "Nhập bộ đề từ URL", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "Đã tạo lượt nhập bộ đề DOL" }).waitFor();
    });
    const created = (await json(jobs, 200, { cookie: admin })).find(job =>
      job.fixture === request.fixture && job.requestedSourceUrl === sourceUrl && !previous.has(job.id));
    assert.ok(created, "The Admin UI should create an import job");
    return created;
  })() : await json(jobs, 201, { cookie: admin, body: request });
const detail = id => json(`${jobs}/${id}`, 200, { cookie: admin });
let children;
for (let step = 0; step < 180; step++) {
  const batch = await detail(parent.id);
  assert.notEqual(batch.status, "failed", batch.error);
  children = batch.study4CollectionTests;
  if (children?.length && children.every(job => ["staged", "failed"].includes(job.status))) break;
  await delay(2000);
}
assert.equal(children?.length, 8);
const tests = await Promise.all(children.map(job => detail(job.id)));
console.log(tests.map(job => ({ source: job.requestedSourceUrl, status: job.status, error: job.error })));
assert.ok(tests.every(job => job.status === "staged"));
const catalog = skill => json("/practice-tests?" + new URLSearchParams({
  exam: "ielts", skill, collection: "dol",
}), 200, { cookie: learner });
function choose(skill) {
  const testNumber = process.env[`DAILYENGLISH_TEST_DOL_${skill.toUpperCase()}_NUMBER`];
  const job = tests.find(job => job.draft.tests[0].skill === skill &&
    (!testNumber || job.draft.tests[0].title.endsWith(`Test ${testNumber}`)));
  assert.ok(job, `Missing ${skill} test ${testNumber ?? ""}`);
  return job;
}
for (const skill of ["reading", "listening"]) assert.deepEqual(await catalog(skill), []);
for (const job of tests) {
  const test = job.draft.tests[0];
  assert.equal(test.sections.length, test.skill === "reading" ? 3 : 4);
  assert.equal(test.sections.flatMap(part => part.groups.flatMap(group => group.questions)).length, 40);
  await call(`${jobs}/${job.id}/approve`, 204, { cookie: admin, method: "POST" });
  await call(`${jobs}/${job.id}/publish`, 200, { cookie: admin, method: "POST" });
}
for (const skill of ["reading", "listening"]) {
  const job = choose(skill);
  const entries = await catalog(skill);
  assert.equal(entries.length, 4);
  const published = await detail(job.id);
  const test = entries.find(entry => entry.id === published.publicationItems[0].testId);
  const attempt = await json("/attempts", 201, { cookie: learner, body: {
    testId: test.id, selection: test.selection, mode: "simulation", targetCorrect: 1,
  } });
  assert.equal(attempt.questions.length, 40);
  if (driver) await inBrowser(learner, async page => {
    await page.goto(`${origin}/app/attempts/${attempt.id}/${skill}`);
    if (skill === "reading") {
      const passage = page.getByRole("region", { name: "Đoạn đọc" });
      const firstQuestions = attempt.questions.filter((q, index) => q.passage?.id !== attempt.questions[index - 1]?.passage?.id);
      assert.equal(firstQuestions.length, 3);
      for (const q of firstQuestions) {
        await page.getByRole("button", { name: `Câu ${q.order}`, exact: true }).click();
        await passage.getByRole("heading", { name: q.passage.title, exact: true }).waitFor();
      }
    } else {
      const clips = attempt.questions.filter((q, index) => q.listening?.id !== attempt.questions[index - 1]?.listening?.id);
      assert.equal(clips.length, 4);
      for (const [index, { order, listening }] of clips.entries()) {
        await page.getByRole("button", { name: `Câu ${order}`, exact: true }).click();
        const audio = page.locator(`audio[src*="${listening.id}"]`);
        await audio.evaluate(player => { player.muted = true; return player.play(); });
        await page.waitForFunction(clipId => {
          const player = document.querySelector(`audio[src*="${clipId}"]`);
          return player?.currentTime > 0 && Number.isFinite(player.duration);
        }, listening.id);
        console.log(`Browser played Listening Section ${index + 1}:`, await audio.evaluate(player => player.duration));
      }
    }
  });
  const question = attempt.questions[0];
  if (skill === "reading") assert.ok(question.passage.documents.length > 0);
  else {
    const clipIds = [...new Set(attempt.questions.map(q => q.listening.id))];
    assert.equal(clipIds.length, 4);
    for (const clip of clipIds) {
      const audio = await call(`/attempts/${attempt.id}/media/${clip}/audio`, 206,
        { cookie: learner, headers: { Range: "bytes=0-63" } });
      assert.equal((await audio.arrayBuffer()).byteLength, 64);
    }
    for (const clip of new Set(attempt.questions.filter(q => q.listening.hasImage).map(q => q.listening.id))) {
      const image = await call(`/attempts/${attempt.id}/media/${clip}/image`, 200, { cookie: learner });
      assert.match(image.headers.get("content-type"), /^image\//);
      assert.ok((await image.arrayBuffer()).byteLength > 0);
    }
  }
  const answers = job.draft.tests[0].sections.flatMap(section => section.groups.flatMap(group => group.questions));
  let revision = attempt.revision;
  for (const [index, answer] of answers.slice(0, 30).entries()) {
    const receipt = await json(`/attempts/${attempt.id}/answers`, 200, { cookie: learner, body: {
      questionId: attempt.questions[index].id, answer: answer.acceptedAnswers?.[0] ?? "ABCDEFGHIJKLMN"[answer.correctIndex],
      clientMutationId: randomUUID(), baseRevision: revision,
    } });
    revision = receipt.revision;
  }
  const score = await json(`/attempts/${attempt.id}/submit`, 200, {
    cookie: learner, method: "POST", headers: { "Idempotency-Key": randomUUID() },
  });
  assert.equal(score.correctCount, 30);
  assert.equal(score.totalCount, 40);
  assert.equal(score.readingBand ?? score.listeningBand, 7);
  if (skill === "listening") assert.equal((await json(`/attempts/${attempt.id}/transcripts`, 200, { cookie: learner })).length, 4);
  console.log(skill, { attemptId: attempt.id, correct: score.correctCount, band: score.readingBand ?? score.listeningBand });
}
