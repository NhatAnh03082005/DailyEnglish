import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { buildTest, LoginRequired } from "../etl/collector/study4.mjs";
import { createCollector } from "../etl/collector/collector.mjs";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const apiOrigin = process.env.DAILYENGLISH_TEST_API_ORIGIN ?? "http://localhost:5000";
const importPath = process.env.DAILYENGLISH_ETL_IMPORT_PATH;
const workerKey = process.env.DAILYENGLISH_ETL_WORKER_KEY ?? "dailyenglish-local-fixture-worker";
assert.ok(importPath, "Run against an isolated Docker project with its own import directory.");
const endpoint = "/admin/etl/jobs";
const study4 = "https://study4.com";
const sources = [1, 2].map(index => `${study4}/tests/${6851 + index}/toeic-lr-collection-1-test-${index}/`);

async function request(path, status, { cookie, body, method = body ? "POST" : "GET", headers } = {}) {
  const response = await fetch(origin + "/api/backend" + path, {
    method, headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }), ...headers },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, status, `${method} ${path}`);
  return response;
}

async function login(account) {
  const response = await request("/auth/login", 200, { body: { email: `${account}@dailyenglish.local`,
    password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only" } });
  return response.headers.get("set-cookie").split(";")[0];
}

function makeCapture(sourceUrl) {
  const counts = [6, 25, 39, 30, 30, 16, 54];
  let number = 0;
  const fixtureParts = counts.map((count, index) => ({
    id: `p-${index}`,
    groups: Array.from({ length: count }, () => {
      number++;
      return {
        questions: [{ number, prompt: index < 2 ? "" : `Fixture question ${number}.`,
          choices: (index === 1 ? ["A", "B", "C"] : ["A", "B", "C", "D"]).map(key => ({ key, text: key })) }],
        passages: index >= 5 ? ["Synthetic reading passage."] : [],
        image: index === 0 ? [`${study4}/media/${number === 2 ? "fixture-webp.jpg" : "fixture.jpg"}`] : [],
        audio: index < 4 ? `${study4}/media/fixture.mp3` : null,
      };
    }),
  }));
  const fixtureAnswers = fixtureParts.map(section => ({ id: section.id,
    items: section.groups.flatMap(({ questions }) => questions.map(question =>
      ({ number: question.number, key: "A", transcript: question.number <= 31 ? ["Synthetic transcript."] : [] }))),
  }));
  const { parts, media } = buildTest(fixtureParts, fixtureAnswers);
  const fullListeningAudioId = "full-listening";
  media.push({ url: `${study4}/media/full.mp3`, file: { id: fullListeningAudioId, mime: "audio/mpeg", name: "full-listening.mp3" } });
  const slug = sourceUrl.split("/").at(-2);
  const title = `Fixture crawl · ${slug}`;
  return { manifest: { format: "study4-package-v1", kind: "test", slug, title, sourceUrl,
    files: media.map(({ file }) => file), test: { id: slug, title, exam: "TOEIC", skill: "LR", minutes: 120, parts, fullListeningAudioId } }, media };
}

const audio = await readFile(new URL("../etl/fixtures/media/packing-audio.mp3", import.meta.url));
// A minimal JPEG marker file tests transport, MIME, and checksum. UI playback uses the actual fixture MP3.
const image = Buffer.from([255, 216, 255, 217]);
const webp = Buffer.from("5249464610000000574542505650382000000000", "hex");
let loginNeeded = false;
let discoveryAttempts = 0;
const runNext = createCollector({ apiOrigin, workerKey, importPath,
  discover(_page, url, prefix) {
    assert.equal(new URL(url).searchParams.get("term"), "TOEIC LR Collection 1 Test");
    assert.equal(prefix, "TOEIC LR Collection 1 Test ");
    if (++discoveryAttempts === 1) throw new LoginRequired();
    return [sources[0], sources[1], sources[0]];
  },
  capture(_page, sourceUrl) { return makeCapture(sourceUrl); },
  download({ file, url }) { return file.mime === "audio/mpeg" ? audio : url.endsWith("/fixture-webp.jpg") ? webp : image; },
  onLoginRequired() { loginNeeded = true; },
});
const [admin, learner] = await Promise.all([login("admin"), login("learner-a")]);
const json = (...args) => request(...args).then(response => response.json());
const detail = id => json(`${endpoint}/${id}`, 200, { cookie: admin });
const summary = collection => json(`${endpoint}/study4-collection?collection=${collection}`, 200, { cookie: admin });
const enqueue = { fixture: "study4-crawl-batch", collection: "lr-1" };
const create = () => json(endpoint, 201, { cookie: admin, body: enqueue });
const jobs = () => json(endpoint, 200, { cookie: admin });
const action = (id, name, status) => request(`${endpoint}/${id}/${name}`, status, { cookie: admin, method: "POST" });
await request(endpoint, 403, { cookie: learner, body: enqueue });
await request(endpoint, 400, { cookie: admin, body: { ...enqueue, collection: "unknown" } });
await request(`${endpoint}/study4-collection?collection=lr-1`, 403, { cookie: learner });
assert.deepEqual(await summary("sample"), { batchId: null, pendingReviewCount: 0, approvedCount: 0 });
assert.equal((await fetch(apiOrigin + "/api/internal/etl/study4/claim", { method: "POST" })).status, 401);
const first = await create();
assert.equal((await runNext()).status, "login-required");
assert.equal(loginNeeded, true);
assert.equal((await detail(first.id)).attempts, 0);
assert.equal((await detail(first.id)).status, "queued");
await delay(12200);
assert.equal((await runNext()).id, first.id);
assert.equal((await detail(first.id)).status, "discovered");
assert.equal((await detail(first.id)).study4DiscoveredCount, 2);
const children = (await jobs()).filter(job => job.study4BatchId === first.id);
assert.deepEqual(children.map(job => job.requestedSourceUrl).sort(), sources);
const firstResults = await Promise.all([runNext(), runNext()]);
assert.ok(firstResults.every(result => result.status === "sent"));
assert.equal(new Set(firstResults.map(result => result.id)).size, 2);

const second = await create();
assert.equal((await runNext()).id, second.id);
const repeated = await detail(second.id);
assert.equal(repeated.study4DiscoveredCount, 2);
assert.deepEqual(repeated.study4CollectionTests.map(test => test.id).sort(), children.map(test => test.id).sort());
assert.equal((await jobs()).filter(job => job.study4BatchId === second.id).length, 0);

async function staged(id) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const job = await detail(id);
    if (job.status === "staged") return job;
    assert.ok(["queued", "running"].includes(job.status), job.error);
    await delay(400);
  }
  assert.fail("Study4 job did not stage.");
}

const drafts = await Promise.all(children.map(({ id }) => staged(id)));
assert.deepEqual(await summary("lr-1"), { batchId: second.id, pendingReviewCount: 2, approvedCount: 0 });
const job = drafts[0];
for (const item of drafts) {
  assert.equal(item.import.sourceUrl, item.requestedSourceUrl);
  assert.equal(item.import.parserVersion, "study4-browser-v1");
  assert.ok(item.sourceSnapshot.size > 0);
  assert.equal(item.draft.tests[0].sections.length, 7);
  assert.equal(item.draft.tests[0].sections.flatMap(part => part.groups).flatMap(group => group.questions).length, 200);
}
const replayed = await action(job.id, "replay", 201).then(response => response.json()).then(({ id }) => staged(id));
assert.equal(replayed.contentHash, job.contentHash);
const otherSource = `${study4}/tests/7862/toeic-lr-collection-2-test-1/`;
const otherBatch = await json(endpoint, 201, { cookie: admin, body: { ...enqueue, collection: "lr-2" } });
const runOther = createCollector({ apiOrigin, workerKey, importPath,
  discover: () => [otherSource],
  capture: (_page, sourceUrl) => makeCapture(sourceUrl),
  download: ({ file }) => file.mime === "audio/mpeg" ? audio : image,
});
assert.equal((await runOther()).id, otherBatch.id);
const other = await staged((await runOther()).id);
const jpg = job.draft.assets.find(asset => asset.contentType === "image/jpeg");
const preview = await request(`${endpoint}/${job.id}/media/${jpg.id}`, 200, { cookie: admin });
assert.equal(preview.headers.get("content-type"), "image/jpeg");
assert.deepEqual(Buffer.from(await preview.arrayBuffer()), image);
const webpAsset = job.draft.assets.find(asset => asset.contentType === "image/webp");
assert.ok(webpAsset.objectKey.endsWith(".webp"));

const search = "/practice-tests?" + new URLSearchParams({ exam: "toeic", scope: "full", q: job.draft.title });
assert.deepEqual(await json(search, 200, { cookie: learner }), []);
await request(`${endpoint}/${second.id}/approve-all`, 403, { cookie: learner, method: "POST" });
await action(job.id, "approve-all", 404);
const approvals = await Promise.all([first.id, second.id].map(id => action(id, "approve-all", 200)
  .then(response => response.json()).then(result => result.approvedCount)));
assert.deepEqual(approvals.sort(), [0, 2]);
assert.ok((await detail(second.id)).study4CollectionTests.every(test => test.status === "approved"));
assert.equal((await detail(other.id)).status, "staged");
assert.equal((await detail(replayed.id)).status, "staged");
assert.deepEqual(await json(search, 200, { cookie: learner }), []);
await action(other.id, "approve", 204);
const pendingSource = `${study4}/tests/6854/toeic-lr-collection-1-test-3/`;
const newest = await create();
const runPending = createCollector({ apiOrigin, workerKey, importPath,
  discover: () => [pendingSource],
  capture: (_page, sourceUrl) => makeCapture(sourceUrl),
  download: ({ file }) => file.mime === "audio/mpeg" ? audio : image,
});
assert.equal((await runPending()).id, newest.id);
const pending = await staged((await runPending()).id);
await request(`${endpoint}/${second.id}/publish-all`, 403, { cookie: learner, method: "POST" });
await action(job.id, "publish-all", 404);
const publications = await Promise.all([first.id, second.id].map(id => action(id, "publish-all", 200)
  .then(response => response.json())));
assert.equal(publications.reduce((total, result) => total + result.publishedCount, 0), drafts.length);
assert.ok(publications.every(result => result.failures.length === 0));
assert.equal((await detail(pending.id)).status, "staged");
assert.equal((await detail(other.id)).status, "approved");
assert.equal((await detail(replayed.id)).status, "staged");
for (const draft of drafts) {
  const published = await detail(draft.id);
  assert.equal(published.status, "published");
  assert.equal(published.publicationItems[0].versionNumber, 1);
}
const retried = await action(second.id, "publish-all", 200).then(response => response.json());
assert.deepEqual(retried, { publishedCount: 0, failures: [] });
const single = await action(job.id, "publish", 200).then(response => response.json());
assert.equal(single.tests[0].versionNumber, 1);
const [test] = await json(search, 200, { cookie: learner });
assert.equal(test.questionCount, 200);
const attempt = await json("/attempts", 201, { cookie: learner, body: {
  testId: test.id, selection: test.selection, mode: "simulation", targetCorrect: 1,
} });
const firstQuestion = attempt.questions[0];
assert.ok(attempt.fullListeningClipId && attempt.fullListeningClipId !== firstQuestion.listening.id);
const fullAudio = `/attempts/${attempt.id}/media/${attempt.fullListeningClipId}/audio`;
await request(fullAudio, 404, { cookie: admin });
const range = await request(fullAudio, 206, { cookie: learner, headers: { Range: "bytes=0-2" } });
assert.equal(range.headers.get("content-type"), "audio/mpeg");
assert.equal((await range.arrayBuffer()).byteLength, 3);
const partAttempt = await json("/attempts", 201, { cookie: learner, body: {
  testId: test.id, selection: { scope: "part", part: 1 }, mode: "simulation", targetCorrect: 1,
} });
assert.equal(partAttempt.fullListeningClipId, undefined);
await request(`/attempts/${partAttempt.id}/media/${attempt.fullListeningClipId}/audio`, 404, { cookie: learner });
for (const [kind, contentType] of [["audio", "audio/mpeg"], ["image", "image/jpeg"]]) {
  const response = await request(`/attempts/${attempt.id}/media/${firstQuestion.listening.id}/${kind}`, 206,
    { cookie: learner, headers: { Range: "bytes=0-2" } });
  assert.equal(response.headers.get("content-type"), contentType);
  assert.equal((await response.arrayBuffer()).byteLength, 3);
}
const webpMedia = await request(`/attempts/${attempt.id}/media/${attempt.questions[1].listening.id}/image`, 200,
  { cookie: learner });
assert.equal(webpMedia.headers.get("content-type"), "image/webp");
assert.deepEqual(Buffer.from(await webpMedia.arrayBuffer()), webp);
await request(`/attempts/${attempt.id}/answers`, 200, { cookie: learner, body: {
  questionId: firstQuestion.id, answer: "A", baseRevision: 0, clientMutationId: randomUUID(),
} });
const result = await json(`/attempts/${attempt.id}/submit`, 200, {
  cookie: learner, method: "POST", headers: { "Idempotency-Key": randomUUID() },
});
assert.equal(result.correctCount, 1);
const driver = process.env.DAILYENGLISH_TEST_PLAYWRIGHT;
if (driver) {
  const dol = await staged(await json(endpoint, 201, { cookie: admin, body: { fixture: "dol-sample-test" } }).then(job => job.id));
  const { chromium } = await import(pathToFileURL(driver).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const separator = admin.indexOf("=");
    await page.context().addCookies([{ name: admin.slice(0, separator), value: admin.slice(separator + 1), url: origin }]);
    await page.goto(origin + "/admin/etl");
    const collection = page.getByRole("region", { name: "Duyệt và xuất bản" });
    const historyFilter = page.getByRole("combobox", { name: "Lọc nguồn dữ liệu" });
    assert.equal(await page.getByRole("region", { name: "Chi tiết ETL" }).count(), 0);
    const counts = await json(`${endpoint}/review-summary`, 200, { cookie: admin });
    const approveAll = collection.getByRole("button", { name: `Duyệt tất cả (${counts.pendingReviewCount})`, exact: true });
    await approveAll.waitFor();
    await historyFilter.selectOption("dol");
    await page.getByText("DOL Tự Học · IELTS · Đề đơn · Fixture DailyEnglish", { exact: true }).last().waitFor();
    await page.getByText("TOEIC LR Collection 2 · Test 1", { exact: true }).waitFor({ state: "hidden" });
    await request(`${endpoint}/approve-all`, 403, { cookie: learner, method: "POST" });
    await request(`${endpoint}/publish-all`, 403, { cookie: learner, method: "POST" });
    await approveAll.click();
    await collection.getByText(`Đã duyệt ${counts.pendingReviewCount} đề.`, { exact: true }).waitFor();
    assert.equal((await detail(pending.id)).status, "approved");
    assert.equal((await detail(dol.id)).status, "approved");
    const publishCount = counts.pendingReviewCount + counts.approvedCount;
    await collection.getByRole("button", { name: `Xuất bản tất cả (${publishCount})`, exact: true }).click();
    await collection.getByText(`Đã xuất bản ${publishCount} đề.`, { exact: true }).waitFor();
    assert.equal((await detail(other.id)).status, "published");
    assert.equal((await detail(pending.id)).status, "published");
    assert.equal((await detail(dol.id)).status, "published");
    await collection.getByRole("button", { name: "Xuất bản tất cả (0)", exact: true }).waitFor();
    console.log("Chromium: source filter and global TOEIC/IELTS approval and publication passed.");
  } finally {
    await browser.close();
  }
}
console.log("Study4 batch fixture: login retry, deduplication, scoped bulk approval and publication, concurrency, stable versions, media and scoring passed.");
