import json
import re
import subprocess
from unicodedata import normalize as unicode_normalize
from urllib.error import HTTPError
from urllib.parse import quote, unquote, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

from .. import practice_snapshot
from .dol_audio import remove_intro

JOB = "dol-url-reading"
LISTENING_JOB = "dol-url-listening"
COLLECTION_JOB = "dol-url-collection"
VERSION = "dol-public-reading-v1"
FULL_VERSION = "dol-public-reading-full-v1"
LISTENING_VERSION = "dol-public-listening-full-v2"
HOST = "tuhoc.dolenglish.vn"
MEDIA_ORIGIN = "https://uonaacwmwvobj.vcdn.cloud"
IMAGE_ORIGIN = "https://suijm9clouobj.vcdn.cloud"
PASSAGE_PREFIX = "/luyen-thi-ielts/ielts-reading-practice-"
FULL_PATH = re.compile(r"/luyen-thi-ielts/(?:ielts-online-test-[a-z0-9-]+-reading(?:-[a-z0-9-]+)?|"
                       r"de-va-dap-an-mt-reading-test-[0-9]+|(?:mt-ielts|ielts-cam-inpired)-[0-9]+-test-[0-9]+-reading)")
LISTENING_PATH = re.compile(r"/luyen-thi-ielts/(?:ielts-online-test-[a-z0-9-]+-listening(?:-[a-z0-9-]+)?|"
                            r"de-va-dap-an-mt-listening-test-[0-9]+|mt-ielts-[0-9]+-test-[0-9]+-listening)")
MEDIA_PATH = re.compile(r"(?:PRIVATE|PUBLIC)/MEDIA/[\w.() -]+\.mp3")
IMAGE_PATH = re.compile(r"(?:(?:PRIVATE|PUBLIC)/MEDIA|PUBLIC/FROM_URL)/[\w.() -]+\.(png|jpe?g)")
IMAGE_TYPES = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg"}
MAP_QUESTIONS = {"DRAG_OUT", "DRAG_OUT_V2"}
WORD_LIMITS = {"ONE": 1, "TWO": 2, "THREE": 3, "FOUR": 4, "FIVE": 5}
PAGE_LIMIT = 4 * 1024 * 1024
NEXT_DATA = re.compile(rb'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', re.DOTALL)
BOOK_PATH = re.compile(r"/luyen-thi-ielts/[a-z0-9-]+/?")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch_manifest(url):
    try:
        with build_opener(NoRedirect()).open(url, timeout=15) as response:
            if response.headers.get_content_type() != "text/html":
                raise ValueError("DOL trả về định dạng khác HTML.")
            page = response.read(PAGE_LIMIT + 1)
    except HTTPError as error:
        if 300 <= error.code < 500 and error.code != 429:
            raise ValueError(f"DOL trả về HTTP {error.code} cho URL này.") from error
        raise
    match = NEXT_DATA.search(page) if len(page) <= PAGE_LIMIT else None
    if not match:
        raise ValueError("Trang DOL vượt giới hạn hoặc thiếu dữ liệu đề.")
    return match[1]


def discover_collection(url):
    parsed = urlsplit(url or "")
    if (parsed.scheme != "https" or parsed.netloc != HOST or parsed.query or parsed.fragment or
            not BOOK_PATH.fullmatch(parsed.path)):
        raise ValueError("URL bộ đề IELTS của DOL không hợp lệ.")
    try:
        page = json.loads(unquote(json.loads(fetch_manifest(url))["props"]["pageProps"]["encryptedData"]))
        if page["urlInfo"]["type"] != "BOOK" or page["urlInfo"]["url"].rstrip("/") != parsed.path.rstrip("/"):
            raise ValueError("URL cần trỏ tới trang bộ đề IELTS của DOL.")
        tests = page["data"]["bookDetail"]["tests"]
        result = []
        for test in tests:
            skill = test["skill"]
            if skill not in ("READING", "LISTENING") or test["testType"] != "FULL_TEST":
                continue
            pattern = FULL_PATH if skill == "READING" else LISTENING_PATH
            paths = [item["url"] for item in test["pages"] if item.get("contentType") == "VIEW_TEST_QUESTION"
                     and item.get("status") == "PUBLISH" and pattern.fullmatch(item.get("url") or "")]
            if len(paths) != 1:
                raise ValueError("Một đề trong bộ không có đúng một trang câu hỏi công khai.")
            result.append(f"https://{HOST}{paths[0]}")
        if not 0 < len(result) <= 20 or len(set(result)) != len(result):
            raise ValueError("Số đề của bộ DOL không hợp lệ hoặc có liên kết trùng.")
        return result
    except (KeyError, TypeError) as error:
        raise ValueError("Không đọc được danh sách đề của bộ DOL.") from error


def editor_text(value, blanks=None, separate_items=False):
    if isinstance(value, str):
        value = json.loads(value)
    if isinstance(value, list):
        return "\n".join(editor_text(node, blanks, separate_items) for node in value)
    if value.get("type") == "blank" and blanks is not None:
        blanks.append(value["id"])
        return f" [{len(blanks)}] "
    if value.get("type") == "editable-blank-void" and blanks is not None:
        blanks.append(value.get("blankId") or value["children"][0]["blankId"])
        return f" [{len(blanks)}] "
    children = [editor_text(node, blanks, separate_items) for node in value.get("children", [])]
    if value.get("type") == "tr":
        return " | ".join(children) + "\n"
    prefix = "\n• " if separate_items and value.get("type") == "li" else ""
    return prefix + value.get("text", "") + "".join(children)


def explanation_for(answer, answer_text):
    detail = (answer.get("explanation") or {}).get("detailExplanation")
    explanation = editor_text(detail).strip() if detail else ""
    # Match the API limit, which counts UTF-16 units rather than Python code points.
    return explanation.encode("utf-16-le")[:2000].decode("utf-16-le", errors="ignore") or f"Đáp án theo DOL Tự Học: {answer_text}"


def choice(prompt, options, answer, kind):
    option_keys = [option["key"] for option in options]
    if len(set(option_keys)) != len(option_keys):
        raise ValueError("Các lựa chọn DOL có mã trùng nhau.")
    answers = [option["value"] for option in options]
    correct = option_keys.index(answer["key"])
    return {"type": kind, "prompt": prompt, "options": answers, "correctIndex": correct,
            "explanation": explanation_for(answer, answers[correct])}


def word_limit(instruction):
    guide = instruction.upper()
    limit = re.search(r"\b(ONE|TWO|THREE|FOUR|FIVE)\s+WORDS?\b", guide)
    number_allowed = re.search(r"\bAND/OR (?:A NUMBER|NUMBERS?)\b", guide) is not None
    if not limit or ("AND/OR" in guide and not number_allowed):
        raise ValueError("Chưa xác định được giới hạn từ cho câu điền của DOL.")
    return WORD_LIMITS[limit[1]] + int(number_allowed), number_allowed


def completion_question(prompt, answer, max_words, kind):
    values = {}
    # DOL separates alternatives with slashes but also uses them inside dates.
    for variant in re.findall(r"\s*\b\d{1,2}/\d{1,2}/\d{4}\b|[^/]+", answer["value"]):
        words = variant.split()
        value = unicode_normalize("NFC", " ".join(words))
        if 0 < len(words) <= max_words:
            values.setdefault(value.casefold(), value)
    if not values:
        raise ValueError("Không có đáp án điền từ nào tuân theo giới hạn từ của DOL.")
    accepted = list(values.values())
    return {"type": kind, "prompt": prompt, "acceptedAnswers": accepted, "maxWords": max_words,
            "explanation": explanation_for(answer, " / ".join(accepted))}


def note_questions(raw, group, listening):
    blanks = []
    table = raw["type"] == "TABLE_COMPLETION_V2"
    sentence = raw["type"] == "SENTENCE_COMPLETE_V2"
    flowchart = raw["type"] in ("FLOWCHART_ANSWER_V2", "FLOW_CHART_DRAG_DROP_V2", "FLOW_CHART_GAP_FILL_V2")
    diagram = raw["type"] == "DIAGRAM_LABEL_COMPLETION_V2"
    editor = ([json.loads(item["editorValue"]) for item in raw["sentences"]] if sentence or flowchart else
              [json.loads(item["editorValue"]) for item in raw["nodeBlanks"]] if diagram else
              raw["editorValue"] if table else raw["paragraph"]["editorValue"])
    if flowchart:
        paragraph = "\n".join("\n".join(filter(None, (item.get("title"), editor_text(node, blanks, separate_items=listening))))
                              for item, node in zip(raw["sentences"], editor, strict=True)).strip()
    else:
        paragraph = editor_text(editor, blanks, separate_items=listening).strip()
    heading = raw.get("heading") or raw.get("question") or ""
    prefix = f"{heading}\n" if heading else ""
    answers = {answer["blankId"]: answer for answer in raw["correctAnswers"]}
    if len(blanks) != len(raw["correctAnswers"]) or len(blanks) != len(answers) or set(blanks) != answers.keys():
        raise ValueError("Chỗ trống và đáp án trên DOL không khớp.")
    if raw["type"] in ("NOTE_COMPLETION_WITH_HINT_V2", "FLOW_CHART_DRAG_DROP_V2"):
        for index, blank in enumerate(blanks, 1):
            prompt = f"{prefix}{paragraph}\nChọn từ cho chỗ trống [{index}]."
            yield choice(prompt, raw["options"], answers[blank], "multiple-choice")
        return
    instruction = editor_text(group["guideline"]["content"]).strip()
    max_words, number_allowed = word_limit(instruction)
    kind = "completion" if sentence else "form-completion" if table and listening else "note-completion"
    for index, blank in enumerate(blanks, 1):
        guidance = f"{instruction}\n" if table or flowchart or diagram or number_allowed else ""
        prompt = f"{guidance}{prefix}{paragraph}\nĐiền từ cho chỗ trống [{index}]."
        yield completion_question(prompt, answers[blank], max_words, kind)


def questions_from(group, listening=False, group_number=None):
    questions = []
    for raw in group["questions"]:
        kind = raw["type"]
        if kind in ("SINGLE_ANSWER_V2", "TFN_ANSWER_V2", "YNN_ANSWER_V2"):
            answer, = raw["correctOptions"]
            style = "true-false-not-given" if kind != "SINGLE_ANSWER_V2" else "multiple-choice"
            questions.append(choice(raw["question"], raw["options"], answer, style))
        elif kind in ("MATCHING_FEATURE_NAME_V2", "MATCHING_DRAG_DROP_V2"):
            for prompt, answer in zip(raw["featureNames"], raw["correctOptions"], strict=True):
                questions.append(choice(prompt["value"], raw["options"], answer, "matching"))
        elif kind == "MATCHING_ENDING_V2":
            for prompt, answer in zip(raw["endingOptions"], raw["correctOptions"], strict=True):
                questions.append(choice(prompt["value"], raw["options"], answer, "matching"))
        elif kind == "MATCHING_HEADING_V2":
            keys = raw["paragraphKeys"]
            answers = raw["correctOptions"]
            labels = keys
            if len(answers) > len(keys) and all(type(key) is int and 0 <= key < len(answers) for key in keys):
                # Older books include the worked examples in the positional answer list.
                answers = [answers[key] for key in keys]
                guide = editor_text(group["guideline"]["content"])
                span = re.search(r"\bfor paragraphs\s+([A-Z])\s*[–-]\s*([A-Z])\b", guide)
                if span:
                    start, end = map(ord, span.groups())
                    if end - start + 1 != len(keys):
                        raise ValueError("Phạm vi đoạn văn trong hướng dẫn DOL không khớp số câu.")
                    labels = range(start - 65, end - 64)
            for key, answer in zip(labels, answers, strict=True):
                if type(key) is not int or not 0 <= key < 26:
                    raise ValueError("Mã đoạn văn DOL không hợp lệ.")
                questions.append(choice(f"Chọn tiêu đề cho đoạn {chr(65 + key)}.", raw["options"], answer, "matching-headings"))
        elif kind == "MATCHING_PARAGRAPH_V2":
            guide = editor_text(group["guideline"]["content"])
            letters = re.search(r"\bA\s*[–-]\s*([B-N])\b", guide)
            if not letters:
                raise ValueError("Không xác định được các đoạn văn cần ghép.")
            options = [{"key": key, "value": chr(65 + key)} for key in range(ord(letters[1]) - 64)]
            for prompt, answer in zip(raw["options"], raw["correctOptions"], strict=True):
                questions.append(choice(prompt["value"], options, answer, "matching"))
        elif kind in ("NOTE_COMPLETION_WITH_HINT_V2", "NOTE_COMPLETION_NO_HINT_V2", "NOTE_FORM_COMPLETION_V2",
                      "TABLE_COMPLETION_V2", "SENTENCE_COMPLETE_V2", "FLOWCHART_ANSWER_V2", "FLOW_CHART_DRAG_DROP_V2",
                      "FLOW_CHART_GAP_FILL_V2", "DIAGRAM_LABEL_COMPLETION_V2"):
            questions.extend(note_questions(raw, group, listening))
        elif kind == "SHORT_ANSWER_V2":
            max_words, _ = word_limit(editor_text(group["guideline"]["content"]))
            answers = {answer["key"]: answer for answer in raw["correctAnswers"]}
            if len(answers) != len(raw["correctAnswers"]) or answers.keys() != {item["key"] for item in raw["sentences"]}:
                raise ValueError("Câu trả lời ngắn và đáp án trên DOL không khớp.")
            for item in raw["sentences"]:
                questions.append(completion_question(item["text"], answers[item["key"]], max_words, "completion"))
        elif kind in MAP_QUESTIONS and listening:
            spots = [spot["text"].strip() for spot in raw["spots"]]
            for label, answer in zip(raw["questions"], raw["correctOptions"], strict=True):
                letter = spots[answer["key"]]
                questions.append({"type": "completion", "prompt": f"{label}\nNhập chữ cái tương ứng trên bản đồ.",
                                  "acceptedAnswers": [letter], "maxWords": 1,
                                  "explanation": explanation_for(answer, letter)})
        elif kind == "DRAG_IN_V2" and listening:
            options = [{"key": index, "value": value.strip()} for index, value in enumerate(raw["options"])]
            for point, answer in zip(raw["questions"], raw["correctOptions"], strict=True):
                questions.append(choice(f"Position {point['text']}", options, answer, "matching"))
        elif kind in ("MULTIPLE_ANSWER_V2", "MULTIPLE_ANSWER"):
            options = raw["options"]
            positions = {option["key"]: index for index, option in enumerate(options)}
            answers = sorted(raw["correctOptions"], key=lambda answer: positions[answer["key"]])
            count = raw.get("maxSelectedOptions", len(answers))
            if count < 2 or len(answers) != count or len({answer["key"] for answer in answers}) != count:
                raise ValueError("Số đáp án của câu chọn nhiều lựa chọn DOL không khớp.")
            for index, answer in enumerate(answers, 1):
                prompt = f"{raw['question']}\nChọn {count} đáp án theo thứ tự chữ cái. Ô {index}/{count}."
                questions.append(choice(prompt, options, answer, "multiple-choice"))
        else:
            raise ValueError(f"Dạng câu DOL chưa hỗ trợ: {kind}.")
    if len(questions) != group["totalQuestion"]:
        raise ValueError("Số câu DOL sau khi chuẩn hóa không khớp nguồn.")
    guidance = (group.get("guideline") or {}).get("content")
    if group_number is not None and guidance:
        directions = editor_text(guidance).strip()
        if directions:
            for question in questions:
                question.update(sourceGroup=group_number, sourceDirections=directions)
    return questions


def image_asset(paths, asset_id):
    path, = paths
    match = IMAGE_PATH.fullmatch(path)
    if not match:
        raise ValueError(f"Đường dẫn ảnh DOL không hợp lệ: {asset_id}.")
    image_type = IMAGE_TYPES[match[1]]
    suffix = "jpg" if image_type == "image/jpeg" else match[1]
    return {"id": asset_id, "fileName": f"{asset_id}.{suffix}", "contentType": image_type, "sourcePath": path}


def reading_section(data, number, assets):
    title = data["name"]
    passage = data["passage"]
    if "paragraphs" in passage:
        paragraphs = [paragraph["content"] for paragraph in passage["paragraphs"]]
        if passage.get("markedBy") == "ALPHABET":
            if len(paragraphs) > 26:
                raise ValueError(f"Passage {number} có quá nhiều đoạn đánh dấu bằng chữ cái.")
            paragraphs = [f"{chr(65 + index)}. {text}" for index, text in enumerate(paragraphs)]
        body = "\n\n".join(paragraphs)
    else:
        body = passage["paragraph"]["content"]
    questions = [question for index, group in enumerate(data["questionGroups"], 1)
                 for question in questions_from(group, group_number=index)]
    if not questions or len(questions) != data.get("totalQuestion", len(questions)):
        raise ValueError(f"Số câu của passage {number} không khớp nguồn.")
    group = {"id": f"passage-{number}", "title": title, "passage": [body], "questions": questions}
    diagrams = {question["nodeImage"]["image"]["path"] for item in data["questionGroups"] for question in item["questions"]
                if question["type"] == "DIAGRAM_LABEL_COMPLETION_V2"}
    if diagrams:
        asset = image_asset(diagrams, f"passage-{number}-diagram")
        group["readingImageId"] = asset["id"]
        assets.append(asset)
    return {"number": number, "title": f"Passage {number}", "groups": [group]}


def listening_section(data, number):
    title = data["name"]
    script = data["script"]
    source_path = script["audio"]["path"]
    if not MEDIA_PATH.fullmatch(source_path):
        raise ValueError(f"Section {number} có đường dẫn audio DOL không hợp lệ.")
    audio_id = f"section-{number}-audio"
    speakers = {character["id"]: character["name"] for character in script.get("characters", [])}
    transcript = []
    for cue in script["subtitle"]:
        if cue["type"] != "cue":
            continue
        text = cue["data"]["text"].strip()
        if text:
            speaker = speakers.get(cue.get("character"))
            transcript.append(f"{speaker}: {text}" if speaker else text)
    if len(transcript) > 100:
        # The published schema caps transcript entries, not the number of subtitle cues.
        group_size = (len(transcript) + 99) // 100
        transcript = ["\n".join(transcript[start:start + group_size])
                      for start in range(0, len(transcript), group_size)]
    questions = [question for index, group in enumerate(data["questionGroups"], 1)
                 for question in questions_from(group, listening=True, group_number=index)]
    if len(questions) != 10 or data["totalQuestion"] != 10 or not transcript:
        raise ValueError(f"Section {number} cần đủ 10 câu và có transcript.")
    section = {"number": number, "title": f"Section {number}", "groups": [{
        "id": f"section-{number}", "title": title, "questions": questions,
        "listening": {"audioId": audio_id, "transcript": transcript},
    }]}
    asset = {"id": audio_id, "fileName": f"{audio_id}.mp3", "contentType": "audio/mpeg", "sourcePath": source_path}
    assets = [asset]
    diagram_questions = [question for group in data["questionGroups"] for question in group["questions"]
                         if question["type"] in MAP_QUESTIONS or question["type"] == "DRAG_IN_V2"]
    maps = {question["image"]["path"] for question in diagram_questions}
    if maps:
        image = image_asset(maps, f"section-{number}-image")
        labels = [{**point, **{axis: question["image"].get(axis) for axis in ("width", "height")}}
                  for question in diagram_questions if question["type"] == "DRAG_IN_V2"
                  for point in question["questions"]]
        if labels:
            if image["contentType"] != "image/png" or any(
                not re.fullmatch(r"[0-9]{1,2}", point["text"]) or
                any(type(point[size]) is not int or not 0 < point[size] <= 4000 or
                    type(point[axis]) is not int or not 0 <= point[axis] < point[size]
                    for axis, size in (("x", "width"), ("y", "height")))
                for point in labels
            ):
                raise ValueError("Nhãn vị trí trên sơ đồ DOL không hợp lệ.")
            image["labels"] = labels
        section["groups"][0]["listening"]["imageId"] = image["id"]
        assets.append(image)
    return section, assets


def listening_asset(asset, data):
    if not asset.get("labels"):
        return remove_intro(asset["contentType"], data)
    filters = ",".join(
        f"drawtext=text={point['text']}:x=w*{point['x']}/{point['width']}:"
        f"y=h*{point['y']}/{point['height']}:fontsize=24*w/{point['width']}:"
        "fontcolor=black:box=1:boxcolor=white:boxborderw=5"
        for point in asset["labels"]
    )
    try:
        result = subprocess.run(
            ["ffmpeg", "-nostdin", "-v", "error", "-i", "pipe:0", "-vf", filters, "-frames:v", "1",
             "-c:v", "png", "-f", "image2pipe", "pipe:1"],
            input=data, capture_output=True, check=True, timeout=20,
        ).stdout
    except (OSError, subprocess.SubprocessError) as error:
        raise ValueError("Không thể hiển thị nhãn vị trí trên sơ đồ DOL.") from error
    if not result.startswith(b"\x89PNG\r\n\x1a\n") or len(result) > practice_snapshot.MEDIA["image/png"][1]:
        raise ValueError("Sơ đồ DOL sau khi thêm nhãn không hợp lệ.")
    return result


def fetch_media(asset, limit):
    path = asset["sourcePath"]
    image = asset["contentType"] in IMAGE_TYPES.values()
    pattern, origin = (IMAGE_PATH, IMAGE_ORIGIN) if image else (MEDIA_PATH, MEDIA_ORIGIN)
    if not pattern.fullmatch(path):
        raise ValueError("Đường dẫn media DOL không hợp lệ.")
    with build_opener(NoRedirect()).open(origin + "/" + quote(path, safe="/"), timeout=15) as response:
        if response.status != 200 or response.headers.get_content_type() != asset["contentType"]:
            raise ValueError(f"DOL không trả về tệp media hợp lệ cho {asset['id']}.")
        return response.read(limit + 1)


def decode(manifest, source_url, path, full, skill):
    page = json.loads(unquote(manifest["props"]["pageProps"]["encryptedData"]))
    info = page["urlInfo"]
    data = page["data"]["data"]
    expected = "FULL_TEST" if full else "PRACTICE_TEST"
    if (info["url"].rstrip("/") != path or info["type"] != "VIEW_TEST_QUESTION" or
            data["skill"] != skill.upper() or data["testType"] != expected):
        raise ValueError("Trang chi tiết đề IELTS của DOL không khớp với URL.")
    identifier = info["id"]
    if not re.fullmatch(r"[a-z0-9-]{1,80}", identifier):
        raise ValueError("Mã đề DOL không hợp lệ.")
    title = data["name"]
    assets = []
    if skill == "listening":
        sections = data["testSections"]
        if [section["sectionType"] for section in sections] != ["SECTION1", "SECTION2", "SECTION3", "SECTION4"]:
            raise ValueError("Đề Listening toàn bài cần đúng bốn section theo thứ tự.")
        normalized = []
        for number, section in enumerate(sections, 1):
            item, asset = listening_section(section, number)
            normalized.append(item)
            assets.extend(asset)
    elif full:
        sections = data["testSections"]
        if len(sections) != 3 or len({section["name"] for section in sections}) != 3:
            raise ValueError("Đề Reading toàn bài cần đúng ba passage riêng biệt.")
        normalized = [reading_section(section, number, assets) for number, section in enumerate(sections, 1)]
        if sum(len(section["groups"][0]["questions"]) for section in normalized) != 40:
            raise ValueError("Đề IELTS Reading toàn bài cần đủ 40 câu.")
    else:
        part = re.search(r"-passage-([1-3])(?:-|$)", path)
        if not part:
            raise ValueError("Chưa xác định được số passage từ URL DOL.")
        normalized = [reading_section(data, int(part[1]), assets)]
    duration = 30 if skill == "listening" else 60 if full else 20
    track = {"track": "general" if "general-training" in path else "academic"} if skill == "reading" else {}
    return {
        "schemaVersion": 2, "sourceId": f"dol:{identifier}", "kind": "test",
        "title": title, "assets": assets, "tests": [{
            "sourceTestId": identifier, "title": title, "suggestedMinutes": duration,
            "exam": "ielts", "skill": skill, **track, "sections": normalized,
        }],
    }, source_url


def normalize(url, snapshot, *, listening=False):
    parsed = urlsplit(url or "")
    path = parsed.path.rstrip("/")
    full = (LISTENING_PATH if listening else FULL_PATH).fullmatch(path) is not None
    allowed = full or (not listening and path.startswith(PASSAGE_PREFIX))
    if (parsed.scheme != "https" or parsed.netloc.lower() != HOST or parsed.query or parsed.fragment or
            not allowed or not re.fullmatch(r"/[a-z0-9/-]+", path)):
        raise ValueError("URL đề IELTS của DOL không hợp lệ.")
    skill = "listening" if listening else "reading"
    version = LISTENING_VERSION if listening else FULL_VERSION if full else VERSION
    manifest = None if snapshot is not None else fetch_manifest(url)
    return practice_snapshot.normalize(manifest, None, lambda data: decode(data, url, path, full, skill),
                                       version, snapshot, read_asset=fetch_media,
                                       transform_asset=listening_asset if listening else None)
