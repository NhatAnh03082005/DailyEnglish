"""Restore source directions for published DOL tests from their stored manifests."""

import argparse
from base64 import b64encode
from pathlib import Path
import json
import subprocess
import sys


PUBLISHED_SNAPSHOTS = """
WITH snapshots AS (
    SELECT DISTINCT ON (version.id)
        version.id AS version_id, staged."SourceTestId" AS source_test_id,
        imported."SourceUrl" AS "sourceUrl", imported."ObjectKey" AS "objectKey",
        imported."Sha256" AS sha256, imported."Size" AS size
    FROM practice_test_versions version
    JOIN practice_tests test ON test.id = version.practice_test_id
    JOIN etl_staged_tests staged ON staged."PublishedVersionId" = version.id
    JOIN etl_jobs job ON job."ContentHash" = staged."ContentHash"
    JOIN etl_imported_snapshots imported ON imported."JobId" = job."Id"
    WHERE test.exam = 'ielts'
      AND imported."ParserVersion" LIKE 'dol-public-%'
    ORDER BY version.id, imported."ImportedAt", imported."JobId"
)
SELECT row_to_json(snapshots) FROM snapshots;
"""


def extract(snapshots):
    from io import BytesIO
    from urllib.parse import urlsplit
    from zipfile import ZipFile

    from dailyenglish_etl.connectors import dol_url
    from dailyenglish_etl.practice_snapshot import MAX_MANIFEST_BYTES
    from dailyenglish_etl.storage import load_v2_snapshot

    for snapshot in snapshots:
        url = snapshot["sourceUrl"]
        path = urlsplit(url).path.rstrip("/")
        listening = dol_url.LISTENING_PATH.fullmatch(path) is not None
        full = listening or dol_url.FULL_PATH.fullmatch(path) is not None
        with ZipFile(BytesIO(load_v2_snapshot(snapshot))) as archive:
            manifest = archive.getinfo("manifest.json")
            if not 0 < manifest.file_size <= MAX_MANIFEST_BYTES:
                raise ValueError("Invalid stored DOL manifest size.")
            draft, _ = dol_url.decode(json.loads(archive.read(manifest)), url, path, full,
                                      "listening" if listening else "reading")
        test, = draft["tests"]
        if test["sourceTestId"] != snapshot["source_test_id"]:
            raise ValueError(f"Snapshot does not belong to version {snapshot['version_id']}.")
        position = 0
        for section in test["sections"]:
            for group in section["groups"]:
                for question in group["questions"]:
                    position += 1
                    if question.get("sourceDirections"):
                        yield dict(version_id=snapshot["version_id"], position=position,
                                   part=section["number"], prompt=question["prompt"],
                                   question_type=question["type"], options=question.get("options"),
                                   source_group=question["sourceGroup"],
                                   source_directions=question["sourceDirections"])


def update_sql(rows, dry_run):
    encoded = b64encode(json.dumps(rows, ensure_ascii=False).encode("utf-8")).decode("ascii")
    return f"""
BEGIN;
CREATE TEMP TABLE source_guides ON COMMIT DROP AS
SELECT * FROM jsonb_to_recordset(convert_from(decode('{encoded}', 'base64'), 'UTF8')::jsonb)
AS item(version_id uuid, position integer, part integer, prompt text, question_type text, options text[],
        source_group integer, source_directions text);
ALTER TABLE source_guides ADD PRIMARY KEY (version_id, position);

DO $backfill$
DECLARE mismatch record;
BEGIN
    SELECT source.version_id, source.position INTO mismatch FROM source_guides source
        LEFT JOIN practice_questions target ON target.practice_test_version_id = source.version_id
            AND target.position = source.position
        WHERE target.id IS NULL
           OR (target.part, target.prompt, target.question_type)
                IS DISTINCT FROM (source.part, source.prompt, source.question_type)
           OR (SELECT array_agg(option.text ORDER BY option.label) FROM practice_options option
               WHERE option.practice_question_id = target.id) IS DISTINCT FROM source.options
           OR (target.source_directions IS NOT NULL AND
               (target.source_group, target.source_directions)
               IS DISTINCT FROM (source.source_group, source.source_directions))
        LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'DOL archive differs from version %, question %.', mismatch.version_id, mismatch.position;
    END IF;
END $backfill$;

WITH restored AS (
    UPDATE practice_questions target
    SET source_group = source.source_group, source_directions = source.source_directions
    FROM source_guides source
    WHERE target.practice_test_version_id = source.version_id
      AND target.position = source.position AND target.source_directions IS NULL
    RETURNING target.id
)
SELECT count(*) FROM restored;
{"ROLLBACK" if dry_run else "COMMIT"};
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="Validate and roll back the changes.")
    args = parser.parse_args()
    script = Path(__file__).resolve()

    def docker(command, data):
        return subprocess.run(["docker", "compose", "exec", "-T", *command], cwd=script.parents[1],
                              input=data, stdout=subprocess.PIPE, encoding="utf-8", check=True).stdout

    db = ["db", "psql", "-XqAt", "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-v", "ON_ERROR_STOP=1"]
    snapshots = docker(db, PUBLISHED_SNAPSHOTS)
    if not snapshots.strip():
        print("No published DOL snapshots found.")
        return
    # Run the extractor in the worker so it can read the verified archive from S3.
    worker = ["etl", "python", "-c", "import json,sys; exec(json.loads(sys.stdin.readline()))", "--extract"]
    rows = json.loads(docker(worker, json.dumps(script.read_text(encoding="utf-8")) + "\n" + snapshots))
    count = int(docker(db, update_sql(rows, args.dry_run)).strip())
    print(f"Validated {len(rows)} questions in {len({row['version_id'] for row in rows})} versions. "
          f"{'Would restore' if args.dry_run else 'Restored'} directions for {count} questions.")


if __name__ == "__main__":
    if sys.argv[1:] == ["--extract"]:
        print(json.dumps(list(extract(map(json.loads, sys.stdin))), ensure_ascii=False))
    else:
        main()
