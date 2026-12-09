"""Archive live objects in a DailyEnglish bucket without changing their keys."""

import argparse
import hashlib
import json
import os
from contextlib import closing
from pathlib import Path

from .storage import s3_client


METADATA = ("ContentType", "ContentEncoding", "ContentDisposition", "ContentLanguage", "CacheControl", "Metadata")


def transfer(source, destination=None):
    digest = hashlib.sha256()
    size = 0
    for chunk in iter(lambda: source.read(1024 * 1024), b""):
        digest.update(chunk)
        size += len(chunk)
        if destination is not None:
            destination.write(chunk)
    return size, digest.hexdigest()


def object_name(key):
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def objects(client, bucket):
    for page in client.get_paginator("list_objects_v2").paginate(Bucket=bucket):
        yield from page.get("Contents", ())


def metadata(response):
    return {name: response[name] for name in METADATA if response.get(name)}


def export(root, client, bucket):
    directory = root / "objects"
    directory.mkdir(parents=True, exist_ok=False)
    manifest = []
    for item in objects(client, bucket):
        key = item["Key"]
        response = client.get_object(Bucket=bucket, Key=key, IfMatch=item["ETag"])
        with closing(response["Body"]) as body, (directory / object_name(key)).open("xb") as file:
            size, digest = transfer(body, file)
        if size != item["Size"] or size != response["ContentLength"]:
            raise ValueError(f"Object changed during backup: {key}")
        manifest.append({"key": key, "size": size, "sha256": digest, "metadata": metadata(response)})
    with (root / "manifest.json").open("x", encoding="utf-8") as file:
        json.dump({"version": 1, "objects": manifest}, file, ensure_ascii=False, indent=2)
    print(f"Archived {len(manifest)} S3 objects.")


def verify_archive(root):
    with (root / "manifest.json").open(encoding="utf-8") as stream:
        manifest = json.load(stream)
    if manifest["version"] != 1 or not isinstance(manifest["objects"], list):
        raise ValueError("Unsupported object manifest.")
    keys = set()
    for item in manifest["objects"]:
        key = item["key"]
        if not isinstance(key, str) or not key or key in keys:
            raise ValueError("Duplicate or invalid S3 key.")
        keys.add(key)
        file = root / "objects" / object_name(key)
        if file.is_symlink() or not file.is_file():
            raise ValueError(f"Missing archive file: {key}")
        with file.open("rb") as source:
            if transfer(source) != (item["size"], item["sha256"]):
                raise ValueError(f"Archive checksum mismatch: {key}")
    return manifest["objects"]


def restore(root, client, bucket):
    manifest = verify_archive(root)
    if client.list_objects_v2(Bucket=bucket, MaxKeys=1).get("Contents"):
        raise ValueError("The S3 restore bucket must be empty.")
    for item in manifest:
        key = item["key"]
        with (root / "objects" / object_name(key)).open("rb") as file:
            client.upload_fileobj(file, bucket, key, ExtraArgs=item["metadata"])
        response = client.get_object(Bucket=bucket, Key=key)
        with closing(response["Body"]) as body:
            if transfer(body) != (item["size"], item["sha256"]) or metadata(response) != item["metadata"]:
                raise ValueError(f"Restored S3 object differs: {key}")
    if {item["Key"] for item in objects(client, bucket)} != {item["key"] for item in manifest}:
        raise ValueError("Restored S3 keys differ from the archive.")
    print(f"Restored and verified {len(manifest)} S3 objects.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("export", "restore"))
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    operation = export if args.action == "export" else restore
    operation(args.directory, s3_client(), os.environ["ETL_S3_BUCKET"])


if __name__ == "__main__":
    main()
