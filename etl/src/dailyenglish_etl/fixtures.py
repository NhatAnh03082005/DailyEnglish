import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / "fixtures"
FILES = {
    "office-sentences": "office-sentences.json",
    "office-sentences-revised": "office-sentences-revised.json",
    "invalid-sentences": "invalid-sentences.json",
}


def normalize(name):
    try:
        raw = json.loads((ROOT / FILES[name]).read_text(encoding="utf-8"))
        questions = []
        for item in raw["items"]:
            options = [value.strip() for value in item["choices"]]
            if len(options) != 4 or len(set(value.casefold() for value in options)) != 4:
                raise ValueError("Expected four distinct options.")
            questions.append({
                "prompt": item["sentence"].strip(),
                "options": options,
                "correctIndex": ("A", "B", "C", "D").index(item["answer"]),
                "explanation": item["reason"].strip(),
            })
        return {
            "schemaVersion": 1, "sourceId": "fixture:office-sentences",
            "title": raw["title"].strip(), "exam": "toeic", "part": 5, "questions": questions,
        }
    except (KeyError, TypeError, AttributeError, ValueError) as exc:
        raise ValueError("Fixture is invalid: " + str(exc)) from exc
