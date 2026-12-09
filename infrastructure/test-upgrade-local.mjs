import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.match(project ?? "", /^dailyenglish-ci-[a-f0-9]{8}-upgrade$/);
const web = new URL(process.env.DAILYENGLISH_TEST_ORIGIN);
const api = new URL(process.env.DAILYENGLISH_TEST_API_ORIGIN);
assert.equal(web.hostname, "localhost");
assert.equal(api.hostname, "localhost");
assert.notEqual(web.port, "3000");
assert.notEqual(api.port, "5000");
const evidence = process.env.DAILYENGLISH_CI_EVIDENCE;
const legacySha = "b4302507ddd71c5b6137e3105b40dd730d3c4f5b";
const legacyImage = `${project}-b3`;
const webImage = `${project}-web-release`;
const oldWorkspace = join(evidence, "previous-backend");
await mkdir(oldWorkspace);

const shell = (program, args, options = {}) => execFileSync(program, args, {
  encoding: "utf8", timeout: 240_000, maxBuffer: 30 * 1024 * 1024, ...options,
});
const docker = (...args) => shell("docker", args);
const compose = (...args) => docker("compose", "-p", project, ...args);
const baseline = shell("git", ["archive", legacySha, "backend"], { encoding: "buffer" });
shell("tar", ["-xf", "-", "-C", oldWorkspace], { input: baseline });
shell("docker", ["build", "-t", legacyImage, join(oldWorkspace, "backend")], { stdio: "inherit" });
const sql = statement => compose("exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
  "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", statement).trim();
const migrationCount = () => Number(sql('SELECT count(*) FROM "__EFMigrationsHistory"'));
const sqlId = value => {
  assert.match(value, /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
  return `'${value}'`;
};

async function getReady(url) {
  for (let poll = 0; poll < 60; poll++) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) return;
    } catch { /* Wait for migration or process startup. */ }
    await delay(500);
  }
  assert.fail(`Service failed readiness at ${url}`);
}

async function request(path, expected, { cookie, body, method = body ? "POST" : "GET", key } = {}) {
  const response = await fetch(new URL(`/api${path}`, api), {
    method, headers: { Origin: web.origin, ...(cookie && { Cookie: cookie }), ...(key && { "Idempotency-Key": key }),
      ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  if (response.status !== expected) assert.fail(`${path} returned ${response.status}, expected ${expected}`);
  return response;
}
const cookieFor = response => response.headers.get("set-cookie").split(";")[0];
const login = credentials => request("/auth/login", 200, { body: credentials });
const credentials = { email: `legacy-${randomUUID()}@example.test`, password: randomUUID() };
const oldContainer = `${project}-old-api`;
const currentContainer = `${project}-staging-api`;
const webContainer = `${project}-staging-web`;
const names = [];
try {
  const env = { ...process.env, ASPNETCORE_ENVIRONMENT: "Development", ASPNETCORE_HTTP_PORTS: "8080",
    ConnectionStrings__DailyEnglish: `Host=db;Port=5432;Database=dailyenglish_dev;Username=dailyenglish_local;Password=${process.env.DAILYENGLISH_DOCKER_DB_PASSWORD}`,
    Auth__FrontendOrigin: web.origin, DailyEnglishSeed__Password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD };
  shell("docker", ["run", "-d", "--name", oldContainer, "--network", `${project}_default`,
    "-p", `127.0.0.1:${api.port}:8080`, "-e", "ASPNETCORE_ENVIRONMENT", "-e", "ASPNETCORE_HTTP_PORTS",
    "-e", "ConnectionStrings__DailyEnglish", "-e", "Auth__FrontendOrigin", "-e", "DailyEnglishSeed__Password", legacyImage], { env });
  names.push(oldContainer);
  await getReady(new URL("/health/ready", api));
  const oldMigrations = migrationCount();
  assert.equal(oldMigrations, 4);
  const registration = await request("/auth/register", 201, { body: { ...credentials, displayName: "Học viên từ B3" } });
  const id = sqlId((await registration.json()).userId);
  const cookie = cookieFor(registration);
  const [test] = await request("/practice-tests?exam=toeic&part=5", 200, { cookie }).then(r => r.json());
  const attempt = await request("/attempts", 201, { cookie, body: { testId: test.id, targetCorrect: 1, mode: "practice" } }).then(r => r.json());
  await request(`/attempts/${attempt.id}/answers`, 200, { cookie, body: {
    questionId: attempt.questions[0].id, baseRevision: 0, clientMutationId: randomUUID(), answer: "A",
  } });
  const oldResult = await request(`/attempts/${attempt.id}/submit`, 200, { cookie, method: "POST", key: randomUUID() }).then(r => r.json());
  assert.ok(oldResult.awardedXp > 0);
  const oldWord = await request("/vocabulary/words", 201, { cookie, body: { exam: "toeic", lemma: "revised",
    sourceAttemptId: attempt.id, sourceQuestionId: attempt.questions[1].id } }).then(r => r.json());
  const catalogBefore = sql("SELECT count(*) FROM practice_tests");
  docker("rm", "-f", oldContainer);
  names.pop();

  shell("docker", ["compose", "-p", project, "run", "--rm", "--no-deps", "-T", "--build", "-e", "ASPNETCORE_ENVIRONMENT=Staging",
    "api", "dotnet", "DailyEnglish.Api.dll", "--migrate"], { stdio: "inherit" });
  const newMigrations = migrationCount();
  assert.ok(newMigrations > oldMigrations);
  assert.equal(sql("SELECT count(*) FROM practice_tests"), catalogBefore, "Migration must not seed development tests.");
  assert.equal(sql(`SELECT sum("Xp") FROM xp_ledger WHERE "UserId" = ${id}`), String(oldResult.awardedXp));

  compose("run", "-d", "--no-deps", "--service-ports", "--use-aliases", "--name", currentContainer,
    "-e", "ASPNETCORE_ENVIRONMENT=Staging", "-e", "Etl__Enabled=true", "api", "dotnet", "DailyEnglish.Api.dll");
  names.push(currentContainer);
  await getReady(new URL("/health/ready", api));
  const newLogin = await login(credentials);
  assert.match(newLogin.headers.get("set-cookie"), /; secure/i);
  const newer = cookieFor(newLogin);
  const result = await request(`/attempts/${attempt.id}/result`, 200, { cookie: newer }).then(r => r.json());
  assert.equal(result.correctCount, oldResult.correctCount);
  assert.equal(result.awardedXp, oldResult.awardedXp);
  assert.deepEqual((await request("/vocabulary/words?exam=toeic", 200, { cookie: newer }).then(r => r.json())).map(row => row.id), [oldWord.id]);
  assert.equal((await request("/progress/summary", 200, { cookie: newer }).then(r => r.json())).totalXp, oldResult.awardedXp);
  const admin = cookieFor(await login({ email: "admin@dailyenglish.local", password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD }));
  assert.equal((await request("/admin/etl/jobs", 400, { cookie: admin, body: { fixture: "study4-sample-test" } }).then(r => r.json())).code, "fixture_disabled");
  assert.equal(await fetch(new URL("/openapi/v1.json", api)).then(r => r.status), 404);

  shell("docker", ["build", "--target", "production", "-t", webImage, "--build-arg", "APP_ENV=staging", "./apps/web"], { stdio: "inherit" });
  docker("run", "-d", "--name", webContainer, "--network", `${project}_default`, "-p", `127.0.0.1:${web.port}:3000`,
    "-e", "APP_ENV=staging", "-e", "DAILYENGLISH_AUTH_MODE=backend", "-e", "BACKEND_API_ORIGIN=http://api:8080",
    "-e", `AUTH_FRONTEND_ORIGIN=${web.origin}`, webImage);
  names.push(webContainer);
  await getReady(web);
  const home = await (await fetch(web)).text();
  assert.match(home, /noindex/);
  assert.match(await fetch(new URL("/robots.txt", web)).then(r => r.text()), /Disallow: \/\s*$/m);
  const style = home.match(/href="(\/_next\/static\/[^"]+\.css)"/)?.[1];
  assert.ok(style);
  assert.equal(await fetch(new URL(style, web)).then(r => r.status), 200);
  const protectedPage = await fetch(new URL("/app/progress", web), { redirect: "manual" });
  assert.equal(protectedPage.status, 307);
  assert.equal(new URL(protectedPage.headers.get("location"), web).searchParams.get("returnTo"), "/app/progress");
  const authenticated = await fetch(new URL("/api/backend/progress/summary", web), { headers: { Cookie: newer } });
  assert.equal(authenticated.status, 200);
  assert.equal((await authenticated.json()).totalXp, oldResult.awardedXp);
  const report = { legacySha, oldMigrations, newMigrations, xpPreserved: oldResult.awardedXp, stagingRuntime: true };
  await writeFile(join(evidence, "upgrade-result.json"), JSON.stringify(report, null, 2));
  console.log("B13 upgrade passed:", JSON.stringify(report));
} finally {
  for (const name of names.reverse()) docker("rm", "-f", name);
}
