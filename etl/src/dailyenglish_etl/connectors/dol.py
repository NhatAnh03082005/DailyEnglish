from . import common as fields

NAME = "DOL Tự Học"
VERSION = "dol-package-v1"
SKILLS = {"LISTENING": "listening", "READING": "reading", "LISTENING_READING": "listening-reading"}
TYPES = {"choice": "multiple-choice", "matching": "matching", "headings": "matching-headings",
         "true-false-not-given": "true-false-not-given", "short-answer": "completion",
         "form-gap": "form-completion", "note-gap": "note-completion"}
COMPLETION = {"short-answer", "form-gap", "note-gap"}


def decode(data, kind, sample, job):
    location = NAME
    package = fields.field(data, "package", location)
    if (fields.text(data, "format", location) != VERSION or
            fields.text(package, "type", location) != {"test": "exercise", "collection": "series"}[kind]):
        raise ValueError("DOL Tự Học: định dạng hoặc loại gói không khớp với job.")
    package_id = fields.token(package, "id", location)
    namespace = "dol-sample" if sample else "dol"
    return {
        "schemaVersion": 2, "sourceId": f"{namespace}:{package_id}", "kind": kind,
        "title": fields.text(package, "name", location),
        "tests": [_test(test, f"DOL đề {index}") for index, test in enumerate(fields.items(data, "exercises", location), 1)],
        "assets": fields.assets(data, "resources", location, "code", "filename", "contentType"),
    }, fields.source_url(package, "referenceUrl", location, sample, job, "tuhoc.dolenglish.vn")


def _test(data, location):
    test_id = fields.token(data, "code", location)
    location = f"DOL đề {test_id}"
    exam = fields.mapped(data, "qualification", location, fields.EXAMS)
    skill = fields.mapped(data, "module", location, SKILLS)
    return {
        "sourceTestId": test_id, "title": fields.text(data, "name", location),
        "suggestedMinutes": fields.number(data, "durationMinutes", location),
        **fields.test_details(exam, skill, data, "variant", location),
        "sections": [_section(section, location) for section in fields.items(data, "sections", location)],
    }


def _section(data, location):
    number = fields.number(data, "number", location)
    location = f"{location} phần {number}"
    return {"number": number, "title": fields.text(data, "label", location),
            "groups": [_block(block, location) for block in fields.items(data, "blocks", location)]}


def _block(data, location):
    group = fields.token(data, "code", location)
    location = f"{location} nhóm {group}"
    return {
        "id": group, "title": fields.text(data, "label", location),
        **fields.context(data, location, "texts", "recording", "audio", "photo", "captions"),
        "questions": [_question(question, f"{location} câu {index}")
                      for index, question in enumerate(fields.items(data, "questions", location), 1)],
    }


def _question(data, location):
    kind = fields.text(data, "kind", location)
    question = {"type": fields.mapped(data, "kind", location, TYPES),
                "prompt": fields.text(data, "stem", location), "explanation": fields.text(data, "comment", location)}
    if kind in COMPLETION:
        return dict(question, acceptedAnswers=fields.strings(data, "accepted", location),
                    maxWords=fields.number(data, "maxTokens", location))
    choices = fields.strings(data, "alternatives", location)
    position = fields.number(data, "solution", location)
    if position > len(choices):
        raise ValueError(f"{location}: vị trí đáp án vượt quá số lựa chọn.")
    return dict(question, options=choices, correctIndex=position - 1)
