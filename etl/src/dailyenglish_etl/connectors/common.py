import re
from urllib.parse import urlsplit

EXAMS = {"TOEIC": "toeic", "IELTS": "ielts"}
TRACKS = {"Academic": "academic", "General Training": "general"}


def field(data, key, location):
    if not isinstance(data, dict):
        raise ValueError(f"{location} phải là đối tượng JSON.")
    if key not in data:
        raise ValueError(f"{location} thiếu trường {key}.")
    return data[key]


def text(data, key, location):
    value = field(data, key, location)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{location}.{key} phải có nội dung.")
    return value.strip()


def token(data, key, location):
    value = text(data, key, location)
    if not re.fullmatch(r"[a-z0-9-]{1,80}", value):
        raise ValueError(f"{location}.{key} phải là mã chữ thường, số hoặc dấu gạch nối.")
    return value


def number(data, key, location):
    value = field(data, key, location)
    if type(value) is not int or value < 1:
        raise ValueError(f"{location}.{key} phải là số nguyên dương.")
    return value


def items(data, key, location, *, allow_empty=False):
    value = field(data, key, location)
    if not isinstance(value, list) or (not value and not allow_empty):
        raise ValueError(f"{location}.{key} phải là danh sách{' có nội dung' if not allow_empty else ''}.")
    return value


def strings(data, key, location, *, allow_empty=False):
    return [text({"value": item}, "value", f"{location}.{key}[{index}]")
            for index, item in enumerate(items(data, key, location, allow_empty=allow_empty), 1)]


def mapped(data, key, location, values):
    value = text(data, key, location)
    if value not in values:
        raise ValueError(f"{location}.{key} có giá trị chưa được hỗ trợ: {value}.")
    return values[value]


def test_details(exam, skill, data, track_key, location):
    track = mapped(data, track_key, location, TRACKS) if exam == "ielts" and skill == "reading" else None
    if track is None and track_key in data:
        raise ValueError(f"{location}.{track_key} chỉ dùng cho IELTS Reading.")
    return {"exam": exam, "skill": skill, **({"track": track} if track else {})}


def context(data, location, passage_key, listening_key, audio_key, image_key, transcript_key, *, allow_missing_transcript=False):
    if passage_key in data and listening_key in data:
        raise ValueError(f"{location} chứa cả passage và bản nghe.")
    if passage_key in data:
        return {"passage": strings(data, passage_key, location)}
    if listening_key not in data:
        return {}
    recording = data[listening_key]
    clip = f"{location}.{listening_key}"
    listening = {"audioId": token(recording, audio_key, clip),
                 "transcript": strings(recording, transcript_key, clip, allow_empty=allow_missing_transcript)}
    if image_key in recording:
        listening["imageId"] = token(recording, image_key, clip)
    return {"listening": listening}


def assets(data, key, location, id_key, file_key, mime_key):
    return [{"id": token(asset, id_key, f"{location}.{key}[{index}]"),
             "fileName": text(asset, file_key, f"{location}.{key}[{index}]"),
             "contentType": text(asset, mime_key, f"{location}.{key}[{index}]")}
            for index, asset in enumerate(items(data, key, location, allow_empty=True), 1)]


def source_url(data, key, location, sample, job, host):
    if sample:
        return f"fixture://dailyenglish/{job}.json"
    reference = text(data, key, location)
    parsed = urlsplit(reference)
    if (len(reference) > 1000 or any(character.isspace() for character in reference) or
            parsed.scheme != "https" or parsed.netloc.lower() != host or
            not parsed.path.startswith("/") or parsed.path == "/" or parsed.query or parsed.fragment):
        raise ValueError(f"{location}.{key} cần URL HTTPS của {host} có đường dẫn đến đề hoặc bộ đề.")
    return reference
