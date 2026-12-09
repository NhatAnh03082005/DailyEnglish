import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, createReadStream, openSync } from "node:fs";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const db = "dailyenglish_dev";
const user = "dailyenglish_local";
const pgFlags = ["--no-owner", "--no-privileges"];

async function sha256(path) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest("hex");
}

function command(project, args, env, { inputFd = "ignore", outputFd = "pipe" } = {}) {
  const result = spawnSync("docker", ["compose", "-p", project, ...args], {
    encoding: "utf8", stdio: [inputFd, outputFd, "inherit"], timeout: 15 * 60_000, env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(`Docker Compose failed on ${args[0]} for ${project}.`);
  return result.stdout?.trim();
}

function quietWriters(project, env) {
  const writers = command(project, ["ps", "--services", "--status", "running", "api", "etl"], env);
  if (writers) throw Error(`Stop API and ETL in ${project} before copying data.`);
}

function s3(project, action, directory, env) {
  // The helper writes only to the mounted backup directory, under the caller's Linux UID.
  const owner = process.getuid ? `${process.getuid()}:${process.getgid()}` : "0:0";
  const mount = `${directory}:/backup${action === "restore" ? ":ro" : ""}`;
  const output = command(project, ["run", "--rm", "--no-deps", "-T", "--user", owner, "-v", mount,
    "etl", "python", "-m", "dailyenglish_etl.s3_backup", action, "/backup/s3"], env);
  if (output) console.log(output);
}

export async function backupLocal(action, project, destination, env = process.env) {
  if (!["backup", "restore"].includes(action) || !/^[a-z0-9][a-z0-9_-]*$/.test(project ?? "") || !destination)
    throw Error("Usage: node infrastructure/backup-local.mjs backup|restore COMPOSE_PROJECT ARCHIVE_DIRECTORY");

  quietWriters(project, env);
  const target = resolve(destination);
  if (action === "backup") await mkdir(target, { mode: 0o700 });
  const directory = await realpath(target);
  const dump = join(directory, "postgres.dump");
  const s3Manifest = join(directory, "s3", "manifest.json");
  const manifest = join(directory, "backup.json");
  if (action === "backup") {
    const fd = openSync(dump, "wx", 0o600);
    try {
      command(project, ["exec", "-T", "db", "pg_dump", "-U", user, "-d", db, "--format=custom", ...pgFlags], env, { outputFd: fd });
    } finally {
      closeSync(fd);
    }
    s3(project, "export", directory, env);
    const files = { postgresSha256: await sha256(dump), s3ManifestSha256: await sha256(s3Manifest) };
    await writeFile(manifest, JSON.stringify({ version: 1, project, createdAt: new Date().toISOString(), ...files }, null, 2),
      { flag: "wx", mode: 0o600 });
    console.log(`Saved PostgreSQL and S3 archive to ${directory}`);
    return;
  }

  const backup = JSON.parse(await readFile(manifest, "utf8"));
  if (backup.version !== 1 || backup.project === project || backup.postgresSha256 !== await sha256(dump) ||
      backup.s3ManifestSha256 !== await sha256(s3Manifest)) throw Error("Invalid archive or restore target is its source.");
  const relations = command(project, ["exec", "-T", "db", "psql", "-qAt", "-U", user, "-d", db, "-v", "ON_ERROR_STOP=1", "-c",
    "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','S','f')"], env);
  if (relations !== "0") throw Error("The PostgreSQL restore database must be empty.");
  s3(project, "restore", directory, env);
  const fd = openSync(dump, "r");
  try {
    command(project, ["exec", "-T", "db", "pg_restore", "-U", user, "-d", db, "--exit-on-error", "--single-transaction", ...pgFlags], env, { inputFd: fd });
  } finally {
    closeSync(fd);
  }
  console.log(`Restored PostgreSQL and S3 to ${project}.`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  await backupLocal(...process.argv.slice(2));
