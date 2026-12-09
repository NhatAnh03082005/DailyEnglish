import os
from pathlib import Path

from . import dol, study4
from .. import practice_snapshot
from ..fixtures import ROOT

JOBS = {f"{provider}-{mode}-{kind}": (connector, mode == "sample", kind)
        for provider, connector in (("study4", study4), ("dol", dol))
        for mode in ("sample", "import") for kind in ("test", "collection")}
JOBS["study4-sample-collection-revised"] = (study4, True, "collection")


def _validate_context(draft):
    assets = {asset["id"]: asset["contentType"] for asset in draft["assets"]}
    for test in draft["tests"]:
        for section in test["sections"]:
            part = section["number"]
            listening = test["skill"] == "listening" or (test["skill"] == "listening-reading" and part <= 4)
            for group in section["groups"]:
                location = f"Đề {test['sourceTestId']}, phần {part}, nhóm {group['id']}"
                if listening:
                    clip = group.get("listening")
                    if clip is None:
                        raise ValueError(f"{location} thiếu audio và transcript.")
                    if assets.get(clip["audioId"]) != "audio/mpeg":
                        raise ValueError(f"{location} thiếu khai báo audio {clip['audioId']}.")
                    image_id = clip.get("imageId")
                    if image_id is not None and assets.get(image_id) != "image/png":
                        raise ValueError(f"{location} thiếu khai báo ảnh {image_id}.")
                    if test["exam"] == "toeic" and part == 1 and image_id is None:
                        raise ValueError(f"{location} thiếu ảnh cho TOEIC Part 1.")
                elif (test["exam"] == "ielts" or part in (6, 7)) and "passage" not in group:
                    raise ValueError(f"{location} thiếu passage.")


def normalize(job, replay_snapshot=None):
    connector, sample, kind = JOBS[job]
    folder = ROOT / "connectors" if sample else Path(os.environ.get("ETL_IMPORT_DIR", "/imports"))
    media = ROOT / "media" if sample else folder / "media"
    try:
        if replay_snapshot is None and not sample and not media.resolve().is_relative_to(folder.resolve()):
            raise ValueError("Thư mục media nằm ngoài gói dữ liệu.")

        def decode(data):
            draft, source_url = connector.decode(data, kind, sample, job)
            _validate_context(draft)
            return draft, source_url

        return practice_snapshot.normalize(folder / f"{job}.json", media, decode, connector.VERSION, replay_snapshot)
    except ValueError as exc:
        raise ValueError(f"{connector.NAME} · {exc}") from exc
