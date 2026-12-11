import os
from uuid import UUID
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
                    if image_id is not None and assets.get(image_id) not in ("image/png", "image/jpeg", "image/webp"):
                        raise ValueError(f"{location} thiếu khai báo ảnh {image_id}.")
                    if test["exam"] == "toeic" and part == 1 and image_id is None:
                        raise ValueError(f"{location} thiếu ảnh cho TOEIC Part 1.")
                elif (test["exam"] == "ielts" or part in (6, 7)) and "passage" not in group:
                    raise ValueError(f"{location} thiếu passage.")


def normalize(job, replay_snapshot=None, *, captured_folder=None, study4_capture=False):
    connector, sample, kind = JOBS[job]
    folder = ROOT / "connectors" if sample else captured_folder or Path(os.environ.get("ETL_IMPORT_DIR", "/imports"))
    media = ROOT / "media" if sample else folder / "media"
    try:
        if replay_snapshot is None and not sample and not media.resolve().is_relative_to(folder.resolve()):
            raise ValueError("Thư mục media nằm ngoài gói dữ liệu.")

        def decode(data):
            options = {"allow_missing_transcript": True} if study4_capture else {}
            draft, source_url = connector.decode(data, kind, sample, job, **options)
            expected_exam = "toeic" if connector is study4 else "ielts"
            if replay_snapshot is None and any(test["exam"] != expected_exam for test in draft["tests"]):
                raise ValueError(f"Nguồn này chỉ nhận đề {expected_exam.upper()}.")
            _validate_context(draft)
            return draft, source_url

        version = "study4-browser-v1" if study4_capture else connector.VERSION
        return practice_snapshot.normalize(folder / f"{job}.json", media, decode, version, replay_snapshot)
    except ValueError as exc:
        raise ValueError(f"{connector.NAME} · {exc}") from exc


def normalize_captured_study4(job):
    root = Path(os.environ.get("ETL_IMPORT_DIR", "/imports")).resolve()
    replay = job.get("replaySnapshot")
    folder = None
    if replay is None:
        folder = root / "study4-crawl" / str(UUID(job["id"])) / str(UUID(job["study4CaptureId"]))
        if not folder.resolve().is_relative_to(root):
            raise ValueError("Thư mục dữ liệu Study4 không hợp lệ.")
    return normalize("study4-import-test", replay, captured_folder=folder, study4_capture=True)
