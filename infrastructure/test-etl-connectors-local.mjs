import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
const endpoint = "/admin/etl/jobs";
const fixtureRoot = new URL("../etl/fixtures/", import.meta.url);

async function request(path, status, { cookie, body, method, requestOrigin = origin } = {}) {
  const result = await fetch(origin + "/api/backend" + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { Origin: requestOrigin, ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  assert.equal(result.status, status, path);
  return result;
}

async function login(account) {
  const result = await request("/auth/login", 200, { body: {
    email: account + "@dailyenglish.local",
    password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only",
  } });
  return result.headers.get("set-cookie").split(";")[0];
}

const [admin, learner] = await Promise.all([login("admin"), login("learner-a")]);
const create = (fixture, cookie = admin, status = 201) =>
  request(endpoint, status, { cookie, body: { fixture } }).then(result => status === 201 ? result.json() : null);
const action = (id, name, status, cookie = admin, requestOrigin = origin) =>
  request(`${endpoint}/${id}/${name}`, status, { cookie, method: "POST", requestOrigin })
    .then(result => status === 201 ? result.json() : null);
const detail = id => request(`${endpoint}/${id}`, 200, { cookie: admin }).then(result => result.json());
const catalogFilters = ["exam=toeic&part=1", "exam=toeic&part=6", "exam=toeic&part=7",
  "exam=ielts&skill=reading&track=academic", "exam=ielts&skill=reading&track=general", "exam=ielts&skill=listening"];
const libraries = () => Promise.all(catalogFilters.map(filters =>
  request(`/practice-tests?${filters}`, 200, { cookie: learner }).then(result => result.json())));

async function finish({ id }, status = "staged") {
  for (let attempt = 0; attempt < 100; attempt++) {
    const job = await detail(id);
    if (job.status === status) return job;
    assert.ok(["queued", "running"].includes(job.status), JSON.stringify(job));
    await delay(400);
  }
  assert.fail(`ETL job ${id} did not reach ${status}`);
}

const before = await libraries();
await create("study4-sample-test", learner, 403);
await create("https://study4.com/unknown", admin, 400);
const jobs = await Promise.all(["study4", "dol"].flatMap(provider => ["test", "collection"].map(async kind => {
  const fixture = `${provider}-sample-${kind}`;
  const job = await finish(await create(fixture));
  assert.equal(job.draft.schemaVersion, 2);
  assert.equal(job.draft.kind, kind);
  assert.equal(job.draft.tests.length, kind === "test" ? 1 : 3);
  assert.equal(job.import.parserVersion, `${provider}-package-v1`);
  assert.equal(job.import.sourceUrl, `fixture://dailyenglish/${fixture}.json`);
  assert.ok(job.draft.sourceId.startsWith(`${provider}-sample:`));
  assert.equal(job.stagedTests.length, job.draft.tests.length);
  assert.ok(job.stagedTests.every(test => test.publishedVersionId === null));
  assert.ok(job.draft.tests.every(test => test.exam === (provider === "study4" ? "toeic" : "ielts")));
  await action(job.id, "publish", 409);
  return job;
})));
const [studyTest, studyCollection, dolTest, dolCollection] = jobs;
const group = test => test.sections[0].groups[0];
assert.equal(group(studyTest.draft.tests[0]).questions[0].correctIndex, 0);
const studyListening = group(studyCollection.draft.tests.find(test => test.skill === "listening"));
assert.equal(studyListening.questions[0].correctIndex, 1);
assert.match(studyListening.listening.transcript[1], /stacking cardboard boxes/);
assert.equal(studyListening.listening.imageId, "packing-image");
assert.equal(studyCollection.draft.assets.length, 2);
const dolReading = group(dolTest.draft.tests[0]);
assert.equal(dolReading.questions[0].type, "matching-headings");
assert.equal(dolReading.questions[0].correctIndex, 0);
assert.deepEqual(dolReading.questions[1].acceptedAnswers, ["date"]);
assert.ok(dolReading.passage.length > 0);
const dolListening = group(dolCollection.draft.tests.find(test => test.skill === "listening"));
assert.match(dolListening.listening.transcript[0], /Foster/);
assert.deepEqual(dolListening.questions[0].acceptedAnswers, ["Foster"]);
assert.equal(dolCollection.draft.assets[0].id, dolListening.listening.audioId);
assert.equal(dolCollection.draft.tests.find(test => test.track === "general").skill, "reading");

for (const job of [studyCollection, dolCollection]) {
  const [replayed, repeated] = await Promise.all([
    action(job.id, "replay", 201).then(finish),
    create(job.fixture).then(finish),
  ]);
  assert.equal(replayed.replayOfJobId, job.id);
  for (const checked of [replayed, repeated]) {
    assert.notEqual(checked.id, job.id);
    assert.equal(checked.contentHash, job.contentHash);
    assert.deepEqual(checked.sourceSnapshot, job.sourceSnapshot);
    assert.deepEqual(checked.draft, job.draft);
  }
}
await action(studyTest.id, "retry", 409);
assert.deepEqual(await libraries(), before);

const verifyStorage = `
import hashlib, io, json, os, sys
from pathlib import Path
from zipfile import ZipFile
from dailyenglish_etl import connectors
from dailyenglish_etl.storage import load_v2_snapshot, s3_client

for job in json.loads(sys.argv[1]):
    fixture = job["fixture"]
    reference = job["sourceSnapshot"]
    with ZipFile(io.BytesIO(load_v2_snapshot(reference))) as archive:
        root = connectors.ROOT
        assert archive.read("manifest.json") == (root / "connectors" / (fixture + ".json")).read_bytes()
        for asset in job["draft"]["assets"]:
            extension = asset["objectKey"].rsplit(".", 1)[1]
            name = asset["id"] + "." + extension
            assert archive.read("media/" + name) == (root / "media" / name).read_bytes()
            result = s3_client().get_object(Bucket=os.environ["ETL_S3_BUCKET"], Key=asset["objectKey"])
            with result["Body"] as stream:
                data = stream.read()
            assert data == archive.read("media/" + name)
            assert len(data) == asset["size"] and hashlib.sha256(data).hexdigest() == asset["sha256"]
        connectors.ROOT = Path("/missing-connector-fixtures")
        try:
            draft, imported = connectors.normalize(fixture, reference)
            draft["assets"].sort(key=lambda asset: asset["id"])
            assert draft == job["draft"] and imported["snapshot"] == reference
        finally:
            connectors.ROOT = root
print("Original connector manifests, audio, image and snapshot-only replay verified on S3.")
`;
const selected = jobs.map(({ fixture, draft, sourceSnapshot }) => ({ fixture, draft, sourceSnapshot }));
const compose = ["compose", ...(project ? ["-p", project] : [])];
console.log(execFileSync("docker", [...compose, "exec", "-T", "etl", "python", "-c",
  verifyStorage, JSON.stringify(selected)], { encoding: "utf8", timeout: 45000 }).trim());

// This optional path must point at an empty, disposable bind mount for an isolated Compose project.
const importDir = process.env.DAILYENGLISH_TEST_EMPTY_IMPORT_DIR;
if (importDir) {
  assert.ok(project, "An isolated Compose project is required for the write-and-retry test");
  const stageMissing = async fixture => finish(await create(fixture), "failed");
  const missing = await stageMissing("study4-import-collection");
  assert.match(missing.error, /Thiếu tệp study4-import-collection\.json/);
  assert.equal(missing.draft, null);
  assert.equal(missing.canRetry, true);
  await action(missing.id, "retry", 403, learner);
  await action(missing.id, "retry", 403, admin, "http://localhost:3010");
  await action(missing.id, "replay", 409);
  const loadSample = fixture => readFile(new URL(`connectors/${fixture}.json`, fixtureRoot), "utf8").then(JSON.parse);
  const study4Package = await loadSample("study4-sample-collection");
  study4Package.sourceUrl = "https://study4.com/b72-synthetic-example/";
  await writeFile(join(importDir, "study4-import-collection.json"), JSON.stringify(study4Package), { flag: "wx" });
  const missingMedia = await finish(await action(missing.id, "retry", 201), "failed");
  assert.match(missingMedia.error, /Thiếu tệp packing-audio\.mp3/);
  assert.equal(missingMedia.sourceSnapshot, null);
  const dolPackage = await loadSample("dol-sample-test");
  dolPackage.package.referenceUrl = "https://study4.com/b72-wrong-provider/";
  const dolPath = join(importDir, "dol-import-test.json");
  await writeFile(dolPath, JSON.stringify(dolPackage), { flag: "wx" });
  const wrongProvider = await stageMissing("dol-import-test");
  assert.match(wrongProvider.error, /tuhoc\.dolenglish\.vn/);
  dolPackage.package.referenceUrl = "https://tuhoc.dolenglish.vn/b72-synthetic-example/";
  await writeFile(dolPath, JSON.stringify(dolPackage));
  await mkdir(join(importDir, "media"));
  for (const name of ["packing-audio.mp3", "packing-image.png"]) {
    await copyFile(new URL(`media/${name}`, fixtureRoot), join(importDir, "media", name), constants.COPYFILE_EXCL);
  }
  const [studyReady, dolReady] = await Promise.all([
    action(missingMedia.id, "retry", 201).then(finish), action(wrongProvider.id, "retry", 201).then(finish),
  ]);
  assert.equal(studyReady.draft.sourceId, "study4:toeic-office-samples");
  assert.equal(studyReady.import.sourceUrl, study4Package.sourceUrl);
  assert.equal(dolReady.draft.sourceId, "dol:urban-seed-banks");
  assert.equal(dolReady.import.sourceUrl, dolPackage.package.referenceUrl);
  assert.notEqual(studyReady.contentHash, studyCollection.contentHash);
  const localReplay = await finish(await action(studyReady.id, "replay", 201));
  assert.equal(localReplay.contentHash, studyReady.contentHash);
  assert.deepEqual(localReplay.sourceSnapshot, studyReady.sourceSnapshot);
  assert.equal((await detail(missingMedia.id)).status, "failed");
  assert.deepEqual(await libraries(), before);
  console.log("Missing manifest and media, source URL validation, safe retry and local imports verified.");

  const swappedStudy4 = await loadSample("study4-sample-test");
  swappedStudy4.sourceUrl = study4Package.sourceUrl;
  swappedStudy4.test.exam = "IELTS";
  swappedStudy4.test.track = "Academic";
  await writeFile(join(importDir, "study4-import-test.json"), JSON.stringify(swappedStudy4), { flag: "wx" });
  dolPackage.exercises[0].qualification = "TOEIC";
  delete dolPackage.exercises[0].variant;
  await writeFile(dolPath, JSON.stringify(dolPackage));

  const [studyWrongExam, dolWrongExam] = await Promise.all([
    stageMissing("study4-import-test"), stageMissing("dol-import-test"),
  ]);
  assert.match(studyWrongExam.error, /chỉ nhận đề TOEIC/);
  assert.match(dolWrongExam.error, /chỉ nhận đề IELTS/);
  assert.equal(studyWrongExam.draft, null);
  assert.equal(dolWrongExam.draft, null);
  console.log("Study4 rejected IELTS and DOL rejected TOEIC before staging.");
}
console.log("Study4 and DOL connector fixtures passed for single tests, collections, permissions and staging isolation.");
