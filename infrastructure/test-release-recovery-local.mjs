import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { backupLocal } from "./backup-local.mjs";

const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.match(project ?? "", /^dailyenglish-ci-[a-f0-9]{8}-release$/);
const sourceWeb = new URL(process.env.DAILYENGLISH_TEST_ORIGIN);
assert.equal(sourceWeb.hostname, "localhost");
const base = Number(sourceWeb.port);
assert.ok(base >= 1024 && base !== 3000);
const target = `${project}-restored`;
const targetWeb = new URL(`http://localhost:${base + 3}`);
const targetEnv = { ...process.env, DAILYENGLISH_WEB_PORT: String(base + 3), DAILYENGLISH_API_PORT: String(base + 4),
  DAILYENGLISH_MAIL_PORT: String(base + 5) };
const evidence = process.env.DAILYENGLISH_CI_EVIDENCE;
const archive = join(evidence, "recovery-archive");
const compose = (name, args, env = process.env) =>
  execFileSync("docker", ["compose", "-p", name, ...args], { env, encoding: "utf8", timeout: 180_000 }).trim();
assert.equal(compose(project, ["port", "web", "3000"]), `127.0.0.1:${base}`);

async function request(web, path, expected, { cookie, body, method = body ? "POST" : "GET", headers } = {}) {
  const response = await fetch(new URL(path, web), {
    method, body: body && JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(20000),
    headers: { Origin: web.origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }), ...headers },
  });
  if (response.status !== expected) assert.fail(`${method} ${path}: expected ${expected}, got ${response.status}`);
  return response;
}
const api = (web, path, expected, options) => request(web, `/api/backend${path}`, expected, options);
const cookieFor = response => response.headers.get("set-cookie").split(";")[0];
const credentials = { email: `release-${randomUUID()}@example.test`, password: randomUUID() };
const identity = await api(sourceWeb, "/auth/register", 201, { body: { ...credentials, displayName: "Nghiệm thu DailyEnglish" } });
const owner = cookieFor(identity);
const adminLogin = { email: "admin@dailyenglish.local", password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD };
const admin = cookieFor(await api(sourceWeb, "/auth/login", 200, { body: adminLogin }));
const get = path => api(sourceWeb, path, 200, { cookie: owner }).then(response => response.json());
const post = (path, body, expected = 200) => api(sourceWeb, path, expected, { cookie: owner, body }).then(response => response.json());
const study = (await get("/practice-tests?exam=toeic&part=1&collection=etl-fixture")).find(row => /Packing Supplies/.test(row.title));
const dol = (await get("/practice-tests?exam=ielts&skill=listening&part=1&collection=etl-fixture")).find(row => /Community Workshop/i.test(row.title));
assert.ok(study && dol, "The approved Study4 and DOL fixtures must be visible in the student's catalog.");
await api(sourceWeb, "/admin/etl/jobs", 403, { cookie: owner });
const start = (test, targetCorrect = 1) => post("/attempts", { testId: test.id, targetCorrect, mode: "practice" }, 201);
const toeic = await start(study);
const ielts = await start(dol);
const answer = (attempt, value) => post(`/attempts/${attempt.id}/answers`, { questionId: attempt.questions[0].id,
  answer: value, baseRevision: 0, clientMutationId: randomUUID() });
const submit = attempt => api(sourceWeb, `/attempts/${attempt.id}/submit`, 200, {
  cookie: owner, method: "POST", headers: { "Idempotency-Key": randomUUID() },
}).then(response => response.json());

let browser;
const driver = process.env.DAILYENGLISH_TEST_PLAYWRIGHT;
if (driver) {
  const { chromium } = await import(pathToFileURL(driver).href);
  browser = await chromium.launch();
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  try {
    await page.goto(new URL(`/app/attempts/${toeic.id}/listening?source=api`, sourceWeb).href);
    await page.getByRole("textbox", { name: "Email", exact: true }).fill(credentials.email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(credentials.password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.getByRole("img", { name: "Ảnh của câu hỏi Part 1" }).waitFor();
    await page.getByLabel("Audio bài nghe").waitFor();
    const wrong = page.locator(".answers button").filter({ has: page.getByText("B", { exact: true }) });
    await context.setOffline(true);
    await wrong.click();
    await page.getByText("Mất kết nối · bản nháp lưu trên máy").waitFor();
    assert.deepEqual((await get(`/attempts/${toeic.id}`)).answers, []);
    // Drop the first reconnect save request, reload and let the new page read IndexedDB.
    const writePath = `**/api/backend/attempts/${toeic.id}/answers`;
    await page.route(writePath, route => route.abort());
    await context.setOffline(false);
    await page.getByText("Chưa đồng bộ · bản nháp vẫn lưu trên máy").waitFor();
    await page.reload();
    await page.locator('.answers button[aria-pressed="true"] .answer-key').filter({ hasText: /^B$/ }).waitFor();
    await page.unroute(writePath);
    await page.getByRole("button", { name: "Thử đồng bộ" }).click();
    await page.getByText("Đã lưu", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
    await page.getByRole("button", { name: "Xác nhận nộp bài" }).click();
    await page.waitForURL(new URL(`/app/attempts/${toeic.id}/results?source=api`, sourceWeb).href);
    console.log("Chromium: offline draft, failed sync, reload, retry and submission verified.");
  } finally {
    await browser.close();
  }
} else {
  await answer(toeic, "B");
  await submit(toeic);
}

assert.equal((await get(`/attempts/${toeic.id}/result`)).correctCount, 0);
const retry = await post(`/attempts/${toeic.id}/retry-mistakes`, { targetCorrect: 1 }, 201);
await answer(retry, "A");
assert.equal((await submit(retry)).correctCount, 1);
await answer(ielts, "Foster");
assert.equal((await submit(ielts)).correctCount, 1);
const transcripts = await get(`/attempts/${ielts.id}/transcripts`);
assert.match(transcripts[0].lines[0], /Foster/);

const occurrence = (await get(`/attempts/${ielts.id}/vocabulary?kind=transcript`)).items.find(word => word.lemma === "apron");
assert.ok(occurrence);
const word = await post("/vocabulary/words", { exam: "ielts", lemma: occurrence.lemma, sourceAttemptId: ielts.id,
  sourceQuestionId: occurrence.sourceQuestionId, sourceOccurrenceId: occurrence.id }, 201);
const quiz = await post("/vocabulary/quiz", { exam: "ielts", mode: "rewrite", sessionId: randomUUID(), dueOnly: false }, 201);
const gradedWord = await post("/vocabulary/quiz/answers", { wordId: word.id, exerciseId: quiz.exercises[0].exerciseId, answer: word.lemma });
assert.equal(gradedWord.awardedXp, 10);
assert.equal(gradedWord.newMemoryStatus, "remembered");
await api(sourceWeb, "/lumi/equipment", 200, { cookie: owner, method: "PUT", body: { itemKey: "notebook" } });
const state = await get("/lumi");
const summary = await get("/progress/summary");
const leaderboard = await get("/leaderboard?period=all-time");
assert.equal(summary.savedWords, 1);
assert.equal(state.summary.equippedItem.key, "notebook");
assert.equal(leaderboard.viewer.score, summary.totalXp);

const assets = [[toeic, "audio"], [toeic, "image"], [ielts, "audio"]].map(([attempt, kind]) =>
  `/attempts/${attempt.id}/media/${attempt.questions[0].listening.id}/${kind}`);
const sha = array => createHash("sha256").update(Buffer.from(array)).digest("hex");
const media = (web, cookie, path) => api(web, path, 200, { cookie }).then(async response =>
  [response.headers.get("content-type"), sha(await response.arrayBuffer())]);
const checksums = await Promise.all(assets.map(path => media(sourceWeb, owner, path)));
assert.deepEqual(checksums.map(([type]) => type), ["audio/mpeg", "image/png", "audio/mpeg"]);

const published = (await api(sourceWeb, "/admin/etl/jobs", 200, { cookie: admin }).then(r => r.json()))
  .find(job => job.fixture === "study4-sample-collection-revised" && job.status === "published");
assert.ok(published);
const detailPath = `/admin/etl/jobs/${published.id}`;
const snapshot = (await api(sourceWeb, detailPath, 200, { cookie: admin }).then(r => r.json())).sourceSnapshot;
assert.ok(snapshot?.sha256);

const sourceCounts = (name, env) => compose(name, ["exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
  "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", `SELECT json_build_object(
  'users', (SELECT count(*) FROM "AspNetUsers"),
  'attempts', (SELECT count(*) FROM practice_attempts),
  'results', (SELECT count(*) FROM practice_attempt_results),
  'jobs', (SELECT count(*) FROM etl_jobs),
  'versions', (SELECT count(*) FROM practice_test_versions),
  'words', (SELECT count(*) FROM learner_words),
  'xp', (SELECT count(*) FROM xp_ledger),
  'unlocks', (SELECT count(*) FROM lumi_unlocks),
  'migrations', (SELECT count(*) FROM "__EFMigrationsHistory"))`], env);

compose(project, ["stop", "api", "etl"]);
const counts = sourceCounts(project);
const backupStart = performance.now();
await backupLocal("backup", project, archive);
const backupMs = Math.round(performance.now() - backupStart);
const s3 = JSON.parse(await readFile(join(archive, "s3", "manifest.json"), "utf8"));
assert.ok(s3.objects.some(object => object.key === snapshot.objectKey && object.sha256 === snapshot.sha256));
assert.ok(s3.objects.length >= 3);
await assert.rejects(backupLocal("restore", project, archive), /its source/);
const restoreStart = performance.now();
try {
  compose(target, ["up", "-d", "--wait", "db", "object-storage"], targetEnv);
  compose(target, ["build", "etl"], targetEnv);
  compose(target, ["run", "--rm", "--no-deps", "-T", "etl", "python", "-c", [
    "import os",
    "from botocore.exceptions import ClientError",
    "from dailyenglish_etl.storage import s3_client",
    "client, bucket = s3_client(), os.environ['ETL_S3_BUCKET']",
    "try:",
    "    client.head_bucket(Bucket=bucket)",
    "except ClientError as error:",
    "    if error.response['Error']['Code'] not in ('404', 'NoSuchBucket', 'NotFound'): raise",
    "    client.create_bucket(Bucket=bucket)",
  ].join("\n")], targetEnv);
  await backupLocal("restore", target, archive, targetEnv);
  await assert.rejects(backupLocal("restore", target, archive, targetEnv), /PostgreSQL restore database must be empty/);
  assert.equal(sourceCounts(target, targetEnv), counts);
  compose(target, ["up", "-d", "--build", "--wait"], targetEnv);
  for (let poll = 0; poll < 24; poll++) {
    try {
      if ((await fetch(targetWeb, { signal: AbortSignal.timeout(2500) })).ok) break;
    } catch { /* Wait for Next to accept connections. */ }
    await delay(1000);
  }
  const restored = cookieFor(await api(targetWeb, "/auth/login", 200, { body: credentials }));
  const read = path => api(targetWeb, path, 200, { cookie: restored }).then(r => r.json());
  assert.deepEqual(await read("/progress/summary"), summary);
  assert.deepEqual(await read("/lumi"), state);
  assert.deepEqual((await read("/leaderboard?period=all-time")).viewer, leaderboard.viewer);
  assert.deepEqual((await read("/vocabulary/words?exam=ielts")).map(row => row.id), [word.id]);
  assert.deepEqual(await read(`/attempts/${ielts.id}/transcripts`), transcripts);
  assert.deepEqual(await Promise.all(assets.map(path => media(targetWeb, restored, path))), checksums);
  const restoredAdmin = cookieFor(await api(targetWeb, "/auth/login", 200, { body: adminLogin }));
  const replay = await api(targetWeb, `${detailPath}/replay`, 201, { cookie: restoredAdmin, method: "POST" }).then(r => r.json());
  let staged;
  for (let poll = 0; poll < 90; poll++) {
    staged = await api(targetWeb, `/admin/etl/jobs/${replay.id}`, 200, { cookie: restoredAdmin }).then(r => r.json());
    if (staged.status === "staged") break;
    assert.ok(["queued", "running"].includes(staged.status));
    await delay(400);
  }
  assert.equal(staged.status, "staged");
  assert.deepEqual(staged.sourceSnapshot, snapshot);
  const report = { postgres: JSON.parse(counts), objectCount: s3.objects.length, mediaVerified: checksums.length,
    backupMs, restoreAndSmokeMs: Math.round(performance.now() - restoreStart), replay: staged.status };
  await writeFile(join(evidence, "recovery-result.json"), JSON.stringify(report, null, 2));
  console.log("B13 recovery passed:", JSON.stringify(report));
} finally {
  compose(target, ["down", "--volumes"], targetEnv);
}
