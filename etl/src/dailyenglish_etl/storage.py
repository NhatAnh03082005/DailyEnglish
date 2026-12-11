import hashlib
import os
from contextlib import closing
from functools import lru_cache

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError


class SnapshotStorageError(OSError):
    pass


@lru_cache
def s3_client():
    return boto3.client(
        "s3", endpoint_url=os.environ["ETL_S3_ENDPOINT"], region_name="us-east-1",
        config=Config(connect_timeout=3, read_timeout=5, retries={"total_max_attempts": 1},
                      s3={"addressing_style": "path"}),
    )


def store_wikibooks_snapshot(raw):
    digest = hashlib.sha256(raw).hexdigest()
    key = f"wikibooks/b2-prepositions/{digest}.json"
    return _store(raw, key, digest, "application/json")


MAX_SNAPSHOT_BYTES = 192 * 1024 * 1024


def store_v2_object(raw, folder, suffix, content_type):
    digest = hashlib.sha256(raw).hexdigest()
    return _store(raw, f"v2/{folder}/{digest}.{suffix}", digest, content_type)


def _store(raw, key, digest, content_type):
    try:
        s3_client().put_object(Bucket=os.environ["ETL_S3_BUCKET"], Key=key, Body=raw,
                               ContentType=content_type)
    except (BotoCoreError, ClientError, KeyError) as exc:
        raise SnapshotStorageError("Could not store the ETL object.") from exc
    return {"sha256": digest, "objectKey": key, "size": len(raw)}


def load_v2_snapshot(reference):
    digest, key, size = (reference.get(field) for field in ("sha256", "objectKey", "size"))
    if (not isinstance(digest, str) or len(digest) != 64 or
            any(character not in "0123456789abcdef" for character in digest) or
            key != f"v2/snapshots/{digest}.zip" or type(size) is not int or
            not 0 < size <= MAX_SNAPSHOT_BYTES):
        raise ValueError("Invalid snapshot reference.")
    try:
        response = s3_client().get_object(Bucket=os.environ["ETL_S3_BUCKET"], Key=key)
        with closing(response["Body"]) as stream:
            raw = stream.read(size + 1)
    except (BotoCoreError, ClientError, KeyError) as exc:
        raise SnapshotStorageError("Could not read the ETL snapshot.") from exc
    if len(raw) != size or hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError("The stored ETL snapshot failed checksum verification.")
    return raw
