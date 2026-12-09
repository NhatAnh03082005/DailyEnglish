"""Import the reviewed Wikibooks revision as a text-only practice set."""
import json
import os
import re
import time
from email.utils import parsedate_to_datetime
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from .storage import store_wikibooks_snapshot

JOB = "wikibooks-b2-prepositions"
REVISION = 4682103
TITLE = "English for B2 Students/Unit 1"
URL = ("https://en.wikibooks.org/w/api.php?action=query&format=json&formatversion=2"
       f"&prop=revisions&rvprop=ids%7Ccontent&rvslots=main&revids={REVISION}")
MAX_BYTES = 32 * 1024
last_request = float("-inf")
retry_after_until = float("-inf")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def question(sentence, answer, expression, index):
    choices = [word for word in ("at", "of", "on", "in", "about") if word != answer][:3]
    choices.insert(index % 4, answer)
    return {
        "prompt": "Choose the correct preposition. " + sentence.rstrip(".") + ".",
        "options": choices, "correctIndex": index % 4,
        "explanation": f'The expression is "{expression} {answer}".',
    }


def parse(raw):
    try:
        page, = json.loads(raw)["query"]["pages"]
        revision, = page["revisions"]
        if page["title"] != TITLE or revision["revid"] != REVISION:
            raise ValueError("Unexpected Wikibooks revision.")
        content = revision["slots"]["main"]["content"]
        table = content.split("=== Adjectives + Prepositions ===", 1)[1].split("|}", 1)[0]
        questions = []
        for expression, answer, sentence in re.findall(r"^\| ([a-z]+) \+ ([a-z]+)\n\| ([A-Za-z][A-Za-z .']+)$", table, re.M):
            expression = "worried" if expression == "worry" else expression
            phrase = f"{expression} {answer} "
            if sentence.count(phrase) != 1:
                raise ValueError("Unexpected preposition example in Wikibooks revision.")
            questions.append(question(sentence.replace(phrase, f"{expression} ____ ", 1), answer,
                                      expression, len(questions)))

        exercise = content.split("== Exercises ==", 1)[1]
        prompt = re.search(r"^# ([A-Za-z .']+)$", exercise, re.M)
        solution = re.search(r"^\|([A-Za-z .']+?)\}\}", exercise, re.M)
        blanks = prompt[1].replace(".....", "____")
        filled = solution[1]
        pairs = re.findall(r"([a-z]+) '''([a-z]+)'''", filled)
        if len(questions) != 5 or len(pairs) != 2 or re.sub(r"'''[a-z]+'''", "____", filled) != blanks:
            raise ValueError("Unexpected exercise or answer key in Wikibooks revision.")
        for expression, answer in pairs:
            sentence = blanks
            for other, correct in pairs:
                if other != expression:
                    sentence = sentence.replace(f"{other} ____", f"{other} {correct}")
            questions.append(question(sentence, answer, expression, len(questions)))
        return questions
    except (LookupError, TypeError, ValueError) as exc:
        raise ValueError("Wikibooks response does not match the reviewed text and answer key.") from exc


def download():
    global last_request, retry_after_until
    if time.monotonic() < retry_after_until:
        raise ValueError("Wikibooks requested a cooldown. Try importing again later.")
    time.sleep(max(0, 10 - (time.monotonic() - last_request)))
    contact = os.environ.get("ETL_SOURCE_CONTACT", "https://github.com/NhatAnh03082005/DailyEnglish")
    request = Request(URL, headers={"User-Agent": f"DailyEnglishETL/1.0 ({contact})", "Accept": "application/json"})
    last_request = time.monotonic()
    try:
        with build_opener(NoRedirect).open(request, timeout=10) as response:
            if response.headers.get_content_type() != "application/json":
                raise ValueError("Expected JSON from Wikibooks.")
            raw = response.read(MAX_BYTES + 1)
    except HTTPError as exc:
        if exc.code in (429, 503):
            retry_after = exc.headers.get("Retry-After", "")
            try:
                delay = int(retry_after) if retry_after.isascii() and retry_after.isdecimal() else (
                    parsedate_to_datetime(retry_after).timestamp() - time.time())
            except (ValueError, OverflowError):
                delay = 60
            retry_after_until = time.monotonic() + max(10, delay)
            raise ValueError(f"Wikibooks HTTP {exc.code}. Try importing again after the source cooldown.") from exc
        raise ValueError(f"Wikibooks returned HTTP {exc.code}.") from exc
    if len(raw) > MAX_BYTES:
        raise ValueError("Wikibooks response exceeds the source size limit.")
    return raw


def normalize():
    raw = download()
    questions = parse(raw)
    return {
        "schemaVersion": 1, "sourceId": "wikibooks:b2-prepositions", "title": "Wikibooks · Prepositions",
        "exam": "toeic", "part": 5, "questions": questions,
        "sourceSnapshot": store_wikibooks_snapshot(raw),
    }
