import { spawn, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const groups = {
  core: [
    ["test-part-five-local.mjs", "--docker-expiry"],
    ["test-reading-parts-local.mjs"], ["test-listening-parts-local.mjs"],
    ["test-ielts-reading-local.mjs"], ["test-ielts-listening-local.mjs"],
    ["test-practice-selections-local.mjs"], ["test-practice-scoring-local.mjs"], ["test-practice-catalog-local.mjs"],
    ["test-vocabulary-local.mjs"], ["test-vocabulary-b82-local.mjs"], ["test-xp-local.mjs"],
    ["test-passwords-local.mjs"], ["test-profile-local.mjs"], ["test-home-local.mjs"], ["test-lumi-local.mjs"],
  ],
  rankings: [["test-leaderboard-local.mjs"]],
  sources: [["test-vocabulary-sources-local.mjs"]],
  sets: [["test-vocabulary-sets-local.mjs"]],
  release: [
    ["test-etl-local.mjs", "--publish", "--docker-lease"], ["test-etl-v2-local.mjs"], ["test-etl-connectors-local.mjs"],
    ["test-etl-publication-local.mjs"], ["test-study4-crawl-local.mjs"], ["test-release-recovery-local.mjs"],
  ],
  upgrade: [["test-upgrade-local.mjs"]],
};
const selection = process.argv[2] ?? "all";
const selected = selection === "all" ? Object.keys(groups) : [selection];
if (selected.some(group => !Object.hasOwn(groups, group))) throw Error(`Use one of: all, ${Object.keys(groups).join(", ")}`);
const firstPort = Number(process.env.DAILYENGLISH_CI_FIRST_PORT ?? "13100");
if (!Number.isInteger(firstPort) || firstPort < 1024 || firstPort > 65000) throw Error("Invalid CI port range.");
const runId = randomUUID().slice(0, 8);
const evidence = join(root, ".local", `b13-${runId}`);
await mkdir(evidence, { recursive: true, mode: 0o700 });

function run(program, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { cwd: root, env, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(Error(`${program} ${args[0]} exited with ${code}`)));
  });
}

async function ready(origin) {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const response = await fetch(origin, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch { /* Next may still be starting. */ }
    await delay(1000);
  }
  throw Error(`Frontend did not become ready at ${origin}`);
}

const results = [];
for (const group of selected) {
  const project = `dailyenglish-ci-${runId}-${group}`;
  const base = firstPort + Object.keys(groups).indexOf(group) * 10;
  const importPath = join(evidence, `${group}-imports`);
  await mkdir(importPath);
  const env = { ...process.env,
    DAILYENGLISH_WEB_PORT: String(base), DAILYENGLISH_API_PORT: String(base + 1), DAILYENGLISH_MAIL_PORT: String(base + 2),
    DAILYENGLISH_TEST_ORIGIN: `http://localhost:${base}`, DAILYENGLISH_TEST_API_ORIGIN: `http://localhost:${base + 1}`,
    DAILYENGLISH_TEST_MAIL_ORIGIN: `http://localhost:${base + 2}`, DAILYENGLISH_TEST_COMPOSE_PROJECT: project,
    DAILYENGLISH_CI_EVIDENCE: evidence, DAILYENGLISH_CI_FIRST_PORT: String(base),
    DAILYENGLISH_WRITING_PREVIEW: "false", DAILYENGLISH_DOCKER_SEED_PASSWORD: randomUUID(),
    DAILYENGLISH_TEST_FULL_TOEIC_FIXTURE: "true",
    DAILYENGLISH_DOCKER_DB_PASSWORD: randomUUID(), DAILYENGLISH_ETL_WORKER_KEY: randomUUID(),
    DAILYENGLISH_S3_ACCESS_KEY: "dailyenglish-ci", DAILYENGLISH_S3_SECRET_KEY: randomUUID(),
    DAILYENGLISH_ETL_IMPORT_PATH: importPath, DAILYENGLISH_TEST_EMPTY_IMPORT_DIR: importPath,
  };
  const compose = (...args) => run("docker", ["compose", "-p", project, ...args], env);
  try {
    const services = group === "upgrade" ? ["db"] : ["core", "rankings"].includes(group) ? ["api", "web"] : [];
    await compose("up", "-d", "--build", "--wait", ...services);
    if (group !== "upgrade") await ready(env.DAILYENGLISH_TEST_ORIGIN);
    for (const [script, ...args] of groups[group]) {
      console.log(`[${group}] ${script}`);
      await run(process.execPath, [join("infrastructure", script), ...args], env);
    }
    results.push({ group, passed: true });
  } catch (error) {
    results.push({ group, passed: false, error: error.message });
    console.error(`[${group}] ${error.message}`);
    const logs = execFileSync("docker", ["compose", "-p", project, "logs", "--tail", "60"], { cwd: root, env, encoding: "utf8" });
    await writeFile(join(evidence, `${group}-failure.log`), logs, { mode: 0o600 });
  } finally {
    await compose("down", "--volumes");
  }
}
await writeFile(join(evidence, "results.json"), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results));
console.log(`Local evidence directory: ${evidence}`);
if (results.some(result => !result.passed)) process.exitCode = 1;
