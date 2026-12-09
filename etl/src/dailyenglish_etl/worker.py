import json
import logging
import os
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .fixtures import normalize
from . import connectors, practice_fixtures, wikibooks
from .storage import SnapshotStorageError

LOG = logging.getLogger(__name__)


def post(origin, key, path, payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else b""
    request = Request(origin + "/api/internal/etl" + path, data=data, method="POST",
                      headers={"Content-Type": "application/json", "X-Etl-Worker-Key": key})
    with urlopen(request, timeout=8) as response:
        return json.load(response) if response.status == 200 else None


def process(origin, key, job):
    payload = {"leaseToken": job["leaseToken"]}
    try:
        fixture = job["fixture"]
        if fixture in connectors.JOBS:
            payload["draft"], payload["import"] = connectors.normalize(fixture, job.get("replaySnapshot"))
        elif fixture in practice_fixtures.JOBS:
            payload["draft"], payload["import"] = practice_fixtures.normalize(fixture, job.get("replaySnapshot"))
        else:
            payload["draft"] = wikibooks.normalize() if fixture == wikibooks.JOB else normalize(fixture)
    except ValueError as exc:
        payload["error"] = str(exc)[:500]
    except SnapshotStorageError as exc:
        payload.update(error=str(exc), retryable=True)
    except OSError:
        payload.update(error="Could not fetch Wikibooks." if job["fixture"] == wikibooks.JOB
                       else "Fixture could not be read.", retryable=True)
    for attempt in range(3):
        try:
            post(origin, key, "/" + job["id"] + "/complete", payload)
            LOG.info("Job %s reported", job["id"])
            return
        except HTTPError as exc:
            if exc.code < 500:
                LOG.warning("Job %s completion returned HTTP %s", job["id"], exc.code)
                return
        except (URLError, TimeoutError):
            pass
        time.sleep(attempt + 1)
    LOG.warning("Job %s will be reclaimed after its lease expires", job["id"])


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    origin = os.environ["ETL_API_ORIGIN"].rstrip("/")
    key = os.environ["ETL_WORKER_KEY"]
    while True:
        try:
            job = post(origin, key, "/claim")
            if job:
                process(origin, key, job)
            else:
                time.sleep(2)
        except (URLError, TimeoutError, ValueError) as exc:
            LOG.warning("Claim failed: %s", type(exc).__name__)
            time.sleep(4)


if __name__ == "__main__":
    main()
