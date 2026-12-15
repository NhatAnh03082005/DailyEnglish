import io
import json
import re
from zipfile import BadZipFile, ZipFile, ZipInfo

from .storage import MAX_SNAPSHOT_BYTES, load_v2_snapshot, store_v2_object

MEDIA = {"audio/mpeg": ("mp3", 8 * 1024 * 1024), "image/png": ("png", 2 * 1024 * 1024),
         "image/jpeg": ("jpg", 2 * 1024 * 1024), "image/webp": ("webp", 2 * 1024 * 1024)}
MAX_MANIFEST_BYTES = 1024 * 1024


def _media_limit(draft, asset):
    suffix, limit = MEDIA[asset["contentType"]]
    if suffix == "mp3" and any(test.get("fullListeningAudioId") == asset["id"] for test in draft["tests"]):
        limit = 128 * 1024 * 1024
    return suffix, limit


def _manifest(raw, decode):
    draft, source_url = decode(json.loads(raw))
    if not isinstance(draft["assets"], list) or len(draft["assets"]) > 160:
        raise ValueError("Danh sách media không hợp lệ.")
    file_names = set()
    for asset in draft["assets"]:
        suffix, _ = MEDIA[asset["contentType"]]
        if (not re.fullmatch(r"[a-z0-9-]{1,80}", asset["id"]) or
                asset["fileName"] != f"{asset['id']}.{suffix}" or asset["fileName"] in file_names):
            raise ValueError("Tên tệp media không hợp lệ hoặc bị trùng.")
        file_names.add(asset["fileName"])
    return draft, source_url


def _read_file(root, name, limit):
    path = root / name
    if not path.resolve().is_relative_to(root.resolve()):
        raise ValueError(f"Tệp {name} nằm ngoài thư mục gói dữ liệu.")
    try:
        with path.open("rb") as file:
            raw = file.read(limit + 1)
    except FileNotFoundError as exc:
        raise ValueError(f"Thiếu tệp {name}.") from exc
    if not 0 < len(raw) <= limit:
        raise ValueError(f"Tệp {name} có dung lượng không hợp lệ.")
    return raw


def _make_snapshot(raw_manifest, decode, read_asset):
    draft, _ = _manifest(raw_manifest, decode)
    output = io.BytesIO()
    with ZipFile(output, "w") as archive:
        archive.writestr(ZipInfo("manifest.json"), raw_manifest)
        for asset in sorted(draft["assets"], key=lambda item: item["fileName"]):
            _, limit = _media_limit(draft, asset)
            name = asset["fileName"]
            content = read_asset(asset, limit)
            if not 0 < len(content) <= limit:
                raise ValueError(f"Tệp {name} có dung lượng không hợp lệ.")
            archive.writestr(ZipInfo(f"media/{name}"), content)
            if output.tell() > MAX_SNAPSHOT_BYTES:
                raise ValueError("Fixture snapshot exceeds its size limit.")
    if output.tell() > MAX_SNAPSHOT_BYTES:
        raise ValueError("Fixture snapshot exceeds its size limit.")
    return output.getvalue()


def _unpack_snapshot(raw, decode):
    with ZipFile(io.BytesIO(raw)) as archive:
        entries = archive.infolist()
        if (len(entries) > 161 or len(entries) != len(set(archive.namelist())) or
                sum(entry.file_size for entry in entries) > MAX_SNAPSHOT_BYTES):
            raise ValueError("Invalid snapshot archive contents.")
        if not 0 < archive.getinfo("manifest.json").file_size <= MAX_MANIFEST_BYTES:
            raise ValueError("Invalid snapshot manifest size.")
        draft, source_url = _manifest(archive.read("manifest.json"), decode)
        if set(archive.namelist()) != {"manifest.json", *(f"media/{a['fileName']}" for a in draft["assets"])}:
            raise ValueError("Unexpected snapshot archive files.")
        media = []
        for asset in draft["assets"]:
            content_type = asset["contentType"]
            suffix, limit = _media_limit(draft, asset)
            entry = archive.getinfo(f"media/{asset['fileName']}")
            if not 0 < entry.file_size <= limit:
                raise ValueError("Invalid snapshot media size.")
            data = archive.read(entry)
            if suffix == "png":
                valid_header = data.startswith(b"\x89PNG\r\n\x1a\n")
            elif suffix == "jpg":
                valid_header = data.startswith(b"\xff\xd8\xff")
            elif suffix == "webp":
                valid_header = data.startswith(b"RIFF") and data[8:12] == b"WEBP"
            else:
                valid_header = data.startswith(b"ID3") or len(data) >= 2 and data[0] == 255 and data[1] & 224 == 224
            if not valid_header:
                raise ValueError("Snapshot media does not match its declared type.")
            media.append((asset, content_type, suffix, data))
        return draft, media, source_url


def normalize(manifest, media_root, decode, version, replay_snapshot=None, *, read_asset=None, transform_asset=None):
    try:
        if replay_snapshot is not None:
            raw = load_v2_snapshot(replay_snapshot)
        else:
            manifest_bytes = manifest if isinstance(manifest, bytes) else _read_file(manifest.parent, manifest.name, MAX_MANIFEST_BYTES)
            if not 0 < len(manifest_bytes) <= MAX_MANIFEST_BYTES:
                raise ValueError("Dung lượng dữ liệu nguồn không hợp lệ.")
            raw = _make_snapshot(manifest_bytes, decode, read_asset or
                                 (lambda asset, limit: _read_file(media_root, asset["fileName"], limit)))
        draft, media, source_url = _unpack_snapshot(raw, decode)
    except (BadZipFile, KeyError, TypeError, ValueError, RuntimeError, NotImplementedError) as exc:
        raise ValueError(f"Gói đề không hợp lệ: {exc}") from exc
    snapshot = replay_snapshot if replay_snapshot is not None else store_v2_object(raw, "snapshots", "zip", "application/zip")
    draft["assets"] = [dict(id=asset["id"], contentType=content_type,
                            **store_v2_object(transform_asset(asset, data) if transform_asset else data,
                                              "assets", suffix, content_type))
                       for asset, content_type, suffix, data in media]
    return draft, {"sourceUrl": source_url, "parserVersion": version, "snapshot": snapshot}
