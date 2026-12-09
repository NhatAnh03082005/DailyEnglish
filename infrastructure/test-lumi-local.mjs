import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

const web = new URL(process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3094");
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.match(project ?? "", /^dailyenglish-(?:b11|ci)-[a-z0-9-]+$/, "Use an isolated Docker project.");
assert.ok(web.hostname === "localhost" && web.port && web.port !== "3000");
const compose = args => execFileSync("docker", ["compose", "-p", project, ...args], { encoding: "utf8", timeout: 20000 }).trim();
assert.equal(compose(["port", "web", "3000"]), `127.0.0.1:${web.port}`);
const sql = statement => compose(["exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
  "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", statement]);
function uuid(value) {
  assert.match(value, /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
  return `'${value}'`;
}

async function request(path, expected, { body, cookie, key, method = body || key ? "POST" : "GET", origin = web.origin } = {}) {
  const response = await fetch(new URL(path, web), {
    method, body: body && JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(20000),
    headers: { Origin: origin, ...(body && { "Content-Type": "application/json" }), ...(cookie && { Cookie: cookie }),
      ...(key && { "Idempotency-Key": key }) },
  });
  if (response.status !== expected) assert.fail(`${method} ${path}: expected ${expected}, got ${response.status}: ${await response.text()}`);
  return response;
}

const api = (path, expected, options) => request(`/api/backend${path}`, expected, options);
const cookieFor = response => response.headers.get("set-cookie").split(";")[0];
const load = async cookie => {
  const response = await api("/lumi", 200, { cookie });
  assert.match(response.headers.get("cache-control"), /no-store/);
  return response.json();
};
const owned = state => state.wardrobe.filter(slot => slot.unlocked).map(slot => slot.item.key);
const equip = (cookie, body, expected = 200, origin) => api("/lumi/equipment", expected, { method: "PUT", cookie, body, origin });

async function register(displayName) {
  const credentials = { email: `b11-${randomUUID()}@example.test`, password: randomUUID() };
  const response = await api("/auth/register", 201, { body: { ...credentials, displayName } });
  const account = await response.json();
  return { id: account.userId, cookie: cookieFor(response), credentials };
}

await api("/lumi", 401);
await equip(undefined, { itemKey: "notebook" }, 401);
const guest = await request("/app/pet", 307);
assert.equal(new URL(guest.headers.get("location"), web).searchParams.get("returnTo"), "/app/pet");
const learner = await register("Học viên Lumi B11");
const other = await register("Học viên Lumi mới");
const secondTab = cookieFor(await api("/auth/login", 200, { body: learner.credentials }));
let cookie = learner.cookie;
const get = path => api(path, 200, { cookie }).then(response => response.json());
const post = (path, body, expected = 200) => api(path, expected, { body, cookie }).then(response => response.json());
const [initial, parallelInitial] = await Promise.all([load(cookie), load(secondTab)]);
assert.deepEqual(initial, parallelInitial);
assert.deepEqual(initial.stages.map(stage => stage.name), ["Trứng", "Sơ sinh", "Trưởng thành", "Học giả", "Huyền thoại"]);
assert.equal(initial.summary.stage.level, 1);
assert.equal(initial.summary.equippedItem, null);
assert.equal(initial.wardrobe.length, 10);
assert.deepEqual(owned(initial), ["notebook"]);
await equip(cookie, { itemKey: "notebook" }, 403, "http://outside.example.test");
await equip(cookie, {}, 400);
await equip(cookie, { itemKey: "unknown" }, 400);
assert.equal((await (await equip(cookie, { itemKey: "bow" }, 409)).json()).code, "item_locked");

const [part5] = (await get("/practice-tests?exam=toeic&part=5")).filter(test => test.title.endsWith("Office Operations"));
const create = () => post("/attempts", { testId: part5.id, mode: "practice", targetCorrect: 3 }, 201);
const practice = await create();
for (const [index, answer] of ["A", "B", "C", "D"].entries()) {
  await post(`/attempts/${practice.id}/answers`, { questionId: practice.questions[index].id, answer,
    clientMutationId: randomUUID(), baseRevision: index });
}
// Age only this fixture so the regular minimum-time XP rule is exercised.
sql(`UPDATE practice_attempts SET "StartedAt" = now() - interval '1 minute' WHERE "Id" = ${uuid(practice.id)}`);
const submit = (attempt, session, key) => api(`/attempts/${attempt.id}/submit`, 200, { cookie: session, key }).then(response => response.json());
const key = randomUUID();
const [result, replayed] = await Promise.all([submit(practice, cookie, key), submit(practice, secondTab, key)]);
assert.deepEqual(result, replayed);
assert.equal(result.awardedXp, 25);
const young = await load(cookie);
assert.equal(young.stats.xp, 25);
assert.equal(young.stats.targetsMet, 1);
assert.equal(young.summary.stage.level, 2);
assert.deepEqual(owned(young), ["notebook", "bow"]);
assert.equal((await (await equip(secondTab, { itemKey: "bow" })).json()).summary.equippedItem.key, "bow");
await equip(other.cookie, { itemKey: "bow", userId: learner.id }, 409);
assert.deepEqual(owned(await load(other.cookie)), ["notebook"]);

const blank = await create();
await submit(blank, cookie, randomUUID());
const words = {};
for (const [i, lemma] of ["register", "revised", "coordinator", "refund", "deposit"].entries()) {
  words[lemma] = await post("/vocabulary/words", { exam: "toeic", lemma, sourceAttemptId: blank.id, sourceQuestionId: blank.questions[i].id }, 201);
}
const owner = uuid(learner.id);
function grantAchievements({ xp, targets = 0, records = 0 }) {
  // Seed historical milestones in the isolated DB. The final XP for each boundary is earned via the API.
  const fixtureKey = randomUUID();
  for (const [kind, count, points] of [["target-met", targets, 1], ["personal-record", records, 1], ["word-new", 1, xp - targets - records]]) {
    if (count === 0) continue;
    assert.ok(points > 0);
    sql(`INSERT INTO xp_ledger ("UserId","Kind","EventKey","ActivityType","ActivityId","BusinessId","RuleVersion","OccurredAt","Xp")
      SELECT ${owner}, '${kind}', '${fixtureKey}:' || n, 'attempt', ${uuid(practice.id)}, gen_random_uuid(), 'b11-test', now(), ${points}
      FROM generate_series(1, ${count}) AS n`);
  }
}

async function quizAnswer(word, value = word.lemma) {
  const quiz = await post("/vocabulary/quiz", { exam: "toeic", sessionId: randomUUID(), mode: "rewrite", dueOnly: false }, 201);
  const { exerciseId } = quiz.exercises.find(exercise => exercise.wordId === word.id);
  const body = { exerciseId, wordId: word.id, answer: value };
  return { body, result: await post("/vocabulary/quiz/answers", body) };
}

grantAchievements({ xp: 215 });
sql(`UPDATE learner_words SET "MemoryStatus" = 'mastered', "CorrectStreak" = 3 WHERE "UserId" = ${owner}
      AND "Id" IN (${uuid(words.revised.id)}, ${uuid(words.coordinator.id)})`);
await quizAnswer(words.deposit);
const twoMastered = await load(cookie);
assert.equal(twoMastered.stats.xp, 250);
assert.equal(twoMastered.stats.masteredWords, 2);
assert.equal(twoMastered.summary.stage.level, 2);
assert.ok(owned(twoMastered).includes("headphones"));
await quizAnswer(words.deposit);
const mastered = await quizAnswer(words.deposit);
assert.equal(mastered.result.newMemoryStatus, "mastered");
assert.equal(mastered.result.awardedXp, 0);
assert.equal((await load(cookie)).summary.stage.level, 3);
assert.deepEqual(await post("/vocabulary/quiz/answers", mastered.body), mastered.result);
await quizAnswer(words.deposit, "wrong");
const retained = await load(cookie);
assert.equal(retained.stats.masteredWords, 2);
assert.equal(retained.summary.stage.level, 3);
assert.ok(owned(retained).includes("headphones"));

function addMasteredWords(totalAdded) {
  const saved = words.deposit;
  sql(`INSERT INTO learner_words ("Id","UserId","Exam","Lemma","Meaning","Phonetic","Context","SourceAttemptId","SourceQuestionId",
      "SourceTitle","EntryLemma","SavedAt","FromMistake","DueAt","MemoryStatus","CorrectStreak","CorrectCount","IncorrectCount","XpGranted")
    SELECT gen_random_uuid(), ${owner}, 'ielts', e."Lemma", e."Meaning", e."Phonetic", 'Test context',
      ${uuid(blank.id)}, ${uuid(saved.sourceQuestionId)}, 'Test practice', e."Lemma", now(), false, now(), 'mastered', 3, 3, 0, true
    FROM vocabulary_entries e
    WHERE NOT EXISTS (SELECT 1 FROM learner_words w WHERE w."UserId" = ${owner} AND w."Exam" = 'ielts' AND w."Lemma" = e."Lemma")
    ORDER BY e."Lemma" LIMIT ${totalAdded}`);
}

addMasteredWords(8);
grantAchievements({ xp: 740, targets: 4 });
assert.equal((await load(cookie)).summary.stage.level, 3);
await quizAnswer(words.register);
const scholar = await load(cookie);
assert.equal(scholar.stats.xp, 1000);
assert.equal(scholar.stats.masteredWords, 10);
assert.equal(scholar.summary.stage.level, 4);
assert.ok(owned(scholar).includes("scholar-cap"));

addMasteredWords(15);
grantAchievements({ xp: 2150, targets: 5, records: 3 });
assert.equal((await load(cookie)).summary.stage.level, 4);
await quizAnswer(words.refund);
const legend = await load(cookie);
assert.deepEqual(legend.stats, { xp: 3160, masteredWords: 25, targetsMet: 10, personalRecords: 3 });
assert.equal(legend.summary.stage.level, 5);
assert.equal(legend.summary.nextStage, null);
assert.equal(owned(legend).length, 10);
assert.equal(sql(`SELECT count(*) FROM learner_lumi WHERE "UserId" = ${owner}`), "1");
assert.equal(sql(`SELECT count(*) FROM lumi_unlocks WHERE "UserId" = ${owner}`), "10");
await equip(other.cookie, { itemKey: "legend-staff", userId: learner.id }, 409);

const [staff, glasses] = await Promise.all([
  equip(cookie, { itemKey: "legend-staff" }).then(response => response.json()),
  equip(secondTab, { itemKey: "glasses" }).then(response => response.json()),
]);
assert.equal(staff.summary.equippedItem.key, "legend-staff");
assert.equal(glasses.summary.equippedItem.key, "glasses");
assert.ok(["legend-staff", "glasses"].includes((await load(cookie)).summary.equippedItem.key));
assert.equal((await (await equip(cookie, { itemKey: null })).json()).summary.equippedItem, null);
await equip(cookie, { itemKey: "legend-staff" });
await api("/auth/logout", 204, { cookie, method: "POST" });
await api("/lumi", 401, { cookie });
cookie = cookieFor(await api("/auth/login", 200, { body: learner.credentials }));
const persisted = await load(cookie);
assert.deepEqual(persisted.summary, (await get("/progress/summary")).lumi);
assert.deepEqual(persisted.summary, (await get("/progress/home")).summary.lumi);
assert.equal(persisted.summary.equippedItem.key, "legend-staff");
assert.equal((await load(other.cookie)).summary.stage.level, 1);
const home = await (await request("/", 200, { cookie })).text();
assert.match(home, /Lumi · Huyền thoại/u);
assert.match(home, /Đang dùng Trượng huyền thoại/u);
const publicHome = await (await request("/", 200)).text();
assert.doesNotMatch(publicHome, /Lumi · Huyền thoại|lumi-accessory|data-lumi-stage/u);

const browserRunner = process.env.DAILYENGLISH_TEST_PLAYWRIGHT;
if (browserRunner) {
  const { chromium } = await import(pathToFileURL(browserRunner).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(12000);
    const visit = path => page.goto(new URL(path, web).href);
    const visible = locator => locator.waitFor({ state: "visible" });
    async function login(account) {
      await visible(page.getByRole("heading", { name: "Đăng nhập", exact: true }));
      await page.getByRole("textbox", { name: "Email", exact: true }).fill(account.credentials.email);
      await page.getByLabel("Mật khẩu", { exact: true }).fill(account.credentials.password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    }

    await visit("/app/pet");
    await login(learner);
    const stage = page.getByRole("region", { name: "Giai đoạn hiện tại" });
    await visible(stage.getByRole("heading", { name: "Lumi · Huyền thoại" }));
    const cape = page.getByRole("article", { name: "Áo choàng tím" });
    await cape.getByRole("button", { name: "Trang bị Áo choàng tím" }).click();
    await visible(page.getByRole("status").getByText("Đã trang bị Áo choàng tím."));
    await page.reload();
    await visible(stage.getByText("Áo choàng tím"));
    await page.getByLabel("Mở menu tài khoản").click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await visible(page.getByRole("link", { name: "Đăng nhập", exact: true }));
    await visit("/app/pet");
    await login(learner);
    await visible(stage.getByText("Áo choàng tím"));
    await visit("/app/progress");
    await visible(page.getByRole("region", { name: "Lumi của bạn" }).getByText("Đang dùng Áo choàng tím"));
    await page.setViewportSize({ width: 390, height: 844 });
    await visit("/");
    await visible(page.getByText("Đang dùng Áo choàng tím"));
    await page.getByRole("link", { name: "Tủ đồ Lumi" }).click();
    await visible(cape.getByRole("button", { name: "Tháo Áo choàng tím" }));
    await page.getByLabel("Mở menu tài khoản").click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await visible(page.getByRole("link", { name: "Đăng nhập", exact: true }));
    await visit("/app/pet");
    await login(other);
    await visible(stage.getByRole("heading", { name: "Lumi · Trứng" }));
    await page.getByRole("button", { name: "Đã sở hữu" }).click();
    assert.equal(await page.getByRole("region", { name: "Tủ đồ của Lumi" }).getByRole("article").count(), 1);
    console.log("Browser passed: equip, reload, relogin, profile, home, mobile and a separate new learner.");
  } finally {
    await browser.close();
  }
}

console.log("B11 passed: five stages, ten persistent unlocks, real XP and mastery triggers, concurrent equip, owner isolation and new session.");
