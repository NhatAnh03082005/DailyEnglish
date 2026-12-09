from .fixtures import ROOT
from . import practice_snapshot

JOBS = {"practice-single-v2": "test", "practice-collection-v2": "collection"}


def normalize(job, replay_snapshot=None):
    def decode(draft):
        if (draft["schemaVersion"] != 2 or draft["kind"] != JOBS[job] or
                draft["sourceId"] != f"fixture:{job}"):
            raise ValueError("Unexpected fixture format or source.")
        return draft, f"fixture://dailyenglish/{job}.json"

    return practice_snapshot.normalize(ROOT / f"{job}.json", ROOT / "media", decode,
                                       "fixture-parser-v2-1", replay_snapshot)
