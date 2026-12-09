from . import common as fields

NAME = "Study4"
VERSION = "study4-package-v1"
SKILLS = {"L": "listening", "R": "reading", "LR": "listening-reading"}
TYPES = {"MCQ": "multiple-choice", "MATCH": "matching", "HEADINGS": "matching-headings",
         "TFNG": "true-false-not-given", "FILL": "completion", "FORM": "form-completion", "NOTES": "note-completion"}
COMPLETION = {"FILL", "FORM", "NOTES"}


def decode(data, kind, sample, job):
    location = NAME
    if fields.text(data, "format", location) != VERSION or fields.text(data, "kind", location) != kind:
        raise ValueError("Study4: định dạng hoặc loại gói không khớp với job.")
    slug = fields.token(data, "slug", location)
    tests = [fields.field(data, "test", location)] if kind == "test" else fields.items(data, "tests", location)
    namespace = "study4-sample" if sample else "study4"
    return {
        "schemaVersion": 2, "sourceId": f"{namespace}:{slug}", "kind": kind,
        "title": fields.text(data, "title", location),
        "tests": [_test(test, f"Study4 đề {index}") for index, test in enumerate(tests, 1)],
        "assets": fields.assets(data, "files", location, "id", "name", "mime"),
    }, fields.source_url(data, "sourceUrl", location, sample, job, "study4.com")


def _test(data, location):
    test_id = fields.token(data, "id", location)
    location = f"Study4 đề {test_id}"
    exam = fields.mapped(data, "exam", location, fields.EXAMS)
    skill = fields.mapped(data, "skill", location, SKILLS)
    return {
        "sourceTestId": test_id, "title": fields.text(data, "title", location),
        "suggestedMinutes": fields.number(data, "minutes", location),
        **fields.test_details(exam, skill, data, "track", location),
        "sections": [_part(part, location) for part in fields.items(data, "parts", location)],
    }


def _part(data, location):
    part = fields.number(data, "part", location)
    location = f"{location} phần {part}"
    return {"number": part, "title": fields.text(data, "title", location),
            "groups": [_group(group, location) for group in fields.items(data, "groups", location)]}


def _group(data, location):
    group = fields.token(data, "id", location)
    location = f"{location} nhóm {group}"
    return {
        "id": group, "title": fields.text(data, "title", location),
        **fields.context(data, location, "documents", "clip", "audioId", "imageId", "script"),
        "questions": [_question(question, f"{location} câu {index}")
                      for index, question in enumerate(fields.items(data, "items", location), 1)],
    }


def _question(data, location):
    code = fields.text(data, "type", location)
    question = {"type": fields.mapped(data, "type", location, TYPES),
                "prompt": fields.text(data, "prompt", location),
                "explanation": fields.text(data, "reason", location)}
    if code in COMPLETION:
        return dict(question, acceptedAnswers=fields.strings(data, "answers", location),
                    maxWords=fields.number(data, "wordLimit", location))
    choices = fields.items(data, "choices", location)
    keys = [fields.text(choice, "key", location) for choice in choices]
    answer = fields.text(data, "answer", location)
    if len(set(keys)) != len(keys) or answer not in keys:
        raise ValueError(f"{location}: mã đáp án không khớp với các lựa chọn.")
    return dict(question, options=[fields.text(choice, "text", location) for choice in choices],
                correctIndex=keys.index(answer))
