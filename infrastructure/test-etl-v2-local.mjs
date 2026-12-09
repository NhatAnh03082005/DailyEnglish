import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
const endpoint = "/admin/etl/jobs";

async function call(path, status, { cookie, body, method, requestOrigin = origin } = {}) {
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
  const result = await call("/auth/login", 200, { body: {
    email: account + "@dailyenglish.local",
    password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only",
  } });
  return result.headers.get("set-cookie").split(";")[0];
}

const [admin, learner] = await Promise.all([login("admin"), login("learner-a")]);
const singleFixture = "practice-single-v2";
const collectionFixture = "practice-collection-v2";
const catalogUrl = "/practice-tests?exam=toeic&part=6";
const catalog = () => call(catalogUrl, 200, { cookie: learner }).then(result => result.json());
const before = await catalog();
const create = fixture => call(endpoint, 201, { cookie: admin, body: { fixture } }).then(result => result.json());
const action = (id, name, status, cookie = admin, requestOrigin = origin) =>
  call(`${endpoint}/${id}/${name}`, status, { cookie, method: "POST", requestOrigin });

async function stage({ id }, status = "staged") {
  for (let attempt = 0; attempt < 115; attempt++) {
    const job = await call(`${endpoint}/${id}`, 200, { cookie: admin }).then(result => result.json());
    if (job.status === status) return job;
    assert.ok(["queued", "running"].includes(job.status), JSON.stringify(job));
    await delay(400);
  }
  assert.fail(`ETL job ${id} did not reach ${status}`);
}

function verifyMetadata(job, fixture) {
  assert.equal(job.draft.schemaVersion, 2);
  assert.equal(job.draft.sourceId, `fixture:${fixture}`);
  assert.equal(job.import.sourceUrl, `fixture://dailyenglish/${fixture}.json`);
  assert.match(job.import.parserVersion, /^fixture-parser-v2-\d+$/);
  assert.ok(Date.parse(job.import.importedAt) >= Date.parse(job.createdAt));
  assert.match(job.sourceSnapshot.sha256, /^[a-f0-9]{64}$/);
  assert.equal(job.sourceSnapshot.objectKey, `v2/snapshots/${job.sourceSnapshot.sha256}.zip`);
  assert.deepEqual(job.stagedTests, job.draft.tests.map(test => ({
    sourceTestId: test.sourceTestId, publishedVersionId: null,
  })).sort((a, b) => a.sourceTestId.localeCompare(b.sourceTestId)));
}

const single = await stage(await create(singleFixture));
verifyMetadata(single, singleFixture);
assert.equal(single.draft.kind, "test");
assert.equal(single.draft.tests.length, 1);
assert.deepEqual(single.draft.assets, []);
assert.equal(single.draft.tests[0].sections[0].number, 6);
assert.match(single.draft.tests[0].sections[0].groups[0].passage[0], /loading dock/);

const collection = await stage(await create(collectionFixture));
verifyMetadata(collection, collectionFixture);
assert.equal(collection.draft.kind, "collection");
assert.equal(collection.draft.tests.length, 6);
const ielts = collection.draft.tests.find(test => test.exam === "ielts" && test.skill === "listening");
assert.equal(ielts.sections[0].groups[0].questions[0].acceptedAnswers[0], "Foster");
assert.match(ielts.sections[0].groups[0].listening.transcript[0], /Foster/);
const ieltsReading = collection.draft.tests.filter(test => test.exam === "ielts" && test.skill === "reading");
assert.deepEqual(ieltsReading.map(test => test.track), ["academic", "general"]);
assert.ok(ieltsReading.every(test => test.sections[0].groups[0].passage.length > 0));
const toeicReading = collection.draft.tests.filter(test => test.exam === "toeic" && test.skill === "reading");
assert.deepEqual(toeicReading.map(test => test.sections[0].number), [6, 7]);
assert.equal(toeicReading[1].sections[0].groups[0].passage.length, 2);
const toeicListening = collection.draft.tests.find(test => test.exam === "toeic" && test.skill === "listening");
const { audioId, imageId } = toeicListening.sections[0].groups[0].listening;
assert.deepEqual([audioId, imageId], ["packing-audio", "packing-image"]);
assert.equal(collection.draft.assets.length, 3);

await action(collection.id, "replay", 403, learner);
await action(collection.id, "replay", 403, admin, "http://localhost:3010");
await action(crypto.randomUUID(), "replay", 404);
await action(collection.id, "publish", 409);
const newReplay = await action(collection.id, "replay", 201).then(result => result.json());
assert.equal(newReplay.replayOfJobId, collection.id);
const [replayed, repeated] = await Promise.all([stage(newReplay), create(collectionFixture).then(stage)]);
for (const job of [replayed, repeated]) {
  verifyMetadata(job, collectionFixture);
  assert.notEqual(job.id, collection.id);
  assert.deepEqual(job.draft, collection.draft);
  assert.equal(job.contentHash, collection.contentHash);
  assert.deepEqual(job.sourceSnapshot, collection.sourceSnapshot);
}
assert.equal(replayed.replayOfJobId, collection.id);
assert.equal(repeated.replayOfJobId, null);
assert.deepEqual(await catalog(), before);

const docker = (...args) => execFileSync("docker", ["compose", ...(project ? ["-p", project] : []), ...args],
  { encoding: "utf8", timeout: 45000 });
const verifyStorage = `
import hashlib, io, json, os, sys
from pathlib import Path
from zipfile import ZipFile
from dailyenglish_etl import practice_fixtures as fixtures
from dailyenglish_etl.storage import load_v2_snapshot, s3_client

for job in json.loads(sys.argv[1]):
    snapshot = job["sourceSnapshot"]
    raw = load_v2_snapshot(snapshot)
    client = s3_client()
    bucket = os.environ["ETL_S3_BUCKET"]
    assert client.head_object(Bucket=bucket, Key=snapshot["objectKey"])["ContentType"] == "application/zip"
    with ZipFile(io.BytesIO(raw)) as archive:
        manifest = archive.read("manifest.json")
        assert manifest == (fixtures.ROOT / (job["fixture"] + ".json")).read_bytes()
        assets = {asset["id"]: asset for asset in job["draft"]["assets"]}
        for source in json.loads(manifest)["assets"]:
            name = source["fileName"]
            original = (fixtures.ROOT / "media" / name).read_bytes()
            assert archive.read("media/" + name) == original
            metadata = assets.pop(source["id"])
            result = client.get_object(Bucket=bucket, Key=metadata["objectKey"])
            with result["Body"] as stream:
                media = stream.read()
            assert media == original
            assert len(media) == metadata["size"]
            assert hashlib.sha256(media).hexdigest() == metadata["sha256"]
            assert result["ContentType"] == source["contentType"]
        assert not assets
    saved_root = fixtures.ROOT
    fixtures.ROOT = Path("/missing-fixture-directory")
    try:
        draft, imported = fixtures.normalize(job["fixture"], snapshot)
        draft["assets"].sort(key=lambda asset: asset["id"])
        assert draft == job["draft"]
        assert imported["snapshot"] == snapshot
    finally:
        fixtures.ROOT = saved_root
    try:
        load_v2_snapshot(dict(snapshot, size=snapshot["size"] + 1))
    except ValueError as error:
        assert "checksum" in str(error)
    else:
        raise AssertionError("Invalid S3 receipt was accepted")
print("S3 bytes, checksums and snapshot-only parsing verified")
`;
const jobs = [single, collection].map(({ fixture, draft, sourceSnapshot }) => ({ fixture, draft, sourceSnapshot }));
console.log(docker("exec", "-T", "etl", "python", "-c", verifyStorage, JSON.stringify(jobs)).trim());
console.log("ETL v2 single, collection, permissions, re-import, staging isolation and snapshot replay passed.");
