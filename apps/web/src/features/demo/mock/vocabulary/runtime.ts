import { routes } from "@/shared/lib/routes";

import type { DemoScreen } from "../../demo-routes";
import { flashView } from "../../screens/FlashcardsScreen";
import { studyEmpty } from "../../screens/StudyEmpty";
import { libraryView } from "../../screens/VocabularyLibraryScreen";
import { quizView } from "../../screens/VocabularyQuizScreen";
import type { ViewTools } from "../../view-helpers";
import type { MockHost } from "../host";
import { speak } from "../speech";
import { quizOptions, words } from "./data";

export function createVocabularyMock(host: MockHost, query: URLSearchParams) {
  const { root, screen, store, navigate, redraw, showToast } = host;
  let wordFilter = "all";
  let wordSource = "all";
  let cardIndex = 0;
  let flipped = false;
  let selected: number | undefined;
  let quizCorrect = 0;
  let quizRecorded = false;

  const requestedExam = query.get("exam");
  const dueOnly = query.get("due") === "1";
  const studyBack = query.get("from") === "library" && requestedExam === "toeic" ? routes.vocabularyToeic
    : query.get("from") === "library" && requestedExam === "ielts" ? routes.vocabularyIelts : routes.vocabulary;
  const initial = store.read();
  const studyWords = words.filter(({ exam, term }) => {
    const memory = initial.vocabulary[term];
    return memory && (requestedExam !== "toeic" && requestedExam !== "ielts" || exam === requestedExam)
      && (!dueOnly || memory.due <= Date.now());
  });

  function saveWords(terms: string[], fromMistake: boolean) {
    store.update((data) => {
      terms.forEach((term) => {
        const memory = data.vocabulary[term] ?? { correct: 0, wrong: 0, due: 0 };
        data.vocabulary[term] = { ...memory, fromMistake: fromMistake || memory.fromMistake };
      });
    });
    showToast("Đã lưu vào thư viện cá nhân");
  }

  function click(element: HTMLElement) {
    const action = element.dataset.mock;
    const value = element.dataset.value ?? "";
    if (element.hasAttribute("data-study-exit")) { navigate(studyBack); return true; }
    if (element.dataset.route === "flashcards" || element.dataset.route === "vocab-quiz") {
      const set = element.closest(".toeic-set, .ielts-set");
      const kind = set?.classList.contains("ielts-set") ? "ielts" : set ? "toeic" : "all";
      navigate(`${element.dataset.route === "flashcards" ? routes.flashcards : routes.vocabularyQuiz}?exam=${kind}`);
      return true;
    }
    if (!action) return false;
    switch (action) {
      case "study": {
        const [kind, bank, from] = value.split(":");
        navigate(`${kind === "flashcards" ? routes.flashcards : routes.vocabularyQuiz}?exam=${bank === "ielts" || bank === "toeic" ? bank : "all"}&from=${from === "library" || query.get("from") === "library" ? "library" : "hub"}`);
        return true;
      }
      case "speak-word":
        speak(value, showToast);
        return true;
      case "word-filter":
        wordFilter = value;
        break;
      case "flip":
        flipped = !flipped;
        root.querySelector(".flashcard")?.classList.toggle("flipped", flipped);
        return true;
      case "card-step":
        if (!studyWords.length) return true;
        cardIndex = (cardIndex + Number(value) + studyWords.length) % studyWords.length;
        flipped = false;
        break;
      case "quiz-answer": {
        if (selected !== undefined || !studyWords[cardIndex]) return true;
        selected = Number(value);
        const word = studyWords[cardIndex];
        const right = quizOptions(word, cardIndex).correctIndex === selected;
        if (right) quizCorrect++;
        store.update((next) => {
          const memory = next.vocabulary[word.term] ?? { correct: 0, wrong: 0, due: 0 };
          next.vocabulary[word.term] = {
            ...memory, correct: memory.correct + Number(right), wrong: memory.wrong + Number(!right),
            due: right ? Date.now() + 86_400_000 : 0,
          };
        });
        break;
      }
      case "quiz-next":
        if (selected === undefined) return true;
        selected = undefined;
        cardIndex++;
        if (cardIndex >= studyWords.length && !quizRecorded) {
          quizRecorded = true;
          store.update((next) => {
            const xp = quizCorrect * 5;
            next.xp += xp;
            next.activities.unshift({ title: "Kiểm tra từ vựng", score: `${quizCorrect}/${studyWords.length}`, at: Date.now(), xp });
          });
        }
        break;
      case "quiz-restart":
        cardIndex = quizCorrect = 0;
        selected = undefined;
        quizRecorded = false;
        break;
      default:
        return false;
    }
    redraw();
    return true;
  }

  function change(select: HTMLSelectElement) {
    if (select.dataset.mockChange !== "word-source") return false;
    wordSource = select.value;
    return true;
  }

  function decorate() {
    const data = store.read();
    const dueCount = Object.values(data.vocabulary).filter((memory) => memory.due <= Date.now()).length;
    root.querySelectorAll<HTMLButtonElement>('[data-route="vocab-due"]').forEach((button) => {
      button.textContent = dueCount ? `Ôn ${dueCount} từ đến hạn` : "Đã ôn hết từ đến hạn";
      button.disabled = dueCount === 0;
    });
    for (const kind of ["toeic", "ielts"] as const) {
      const info = root.querySelector(`.vocab-set-card.${kind}-set p`);
      if (!info) continue;
      const list = words.filter(({ exam, term }) => exam === kind && data.vocabulary[term]);
      const due = list.filter(({ term }) => data.vocabulary[term].due <= Date.now()).length;
      info.textContent = `${list.length} từ đã lưu · ${due} từ đến hạn · ${kind === "toeic" ? "Công sở, kinh doanh và dịch vụ." : "Học thuật, khoa học và xã hội."}`;
    }
    const homeReview = root.querySelector(".home-final-cta p");
    if (homeReview) homeReview.textContent = dueCount ? `${dueCount} từ đang chờ ôn và một target mới đang chờ bạn chinh phục.` : "Chọn đề luyện để tiếp tục mục tiêu của bạn.";
  }

  function mount(signal: AbortSignal) {
    if (screen === "flashcards") document.addEventListener("keydown", (event) => {
      if (!studyWords.length || event.code !== "Space" || event.repeat || (event.target instanceof Element && event.target.closest("button, a, input"))) return;
      event.preventDefault();
      flipped = !flipped;
      root.querySelector(".flashcard")?.classList.toggle("flipped", flipped);
    }, { signal });
  }

  return {
    click, change, decorate, mount, saveWords,
    view(to: DemoScreen, tools: ViewTools) {
      switch (to) {
        case "vocabulary-toeic":
        case "vocabulary-ielts":
          return libraryView(to === "vocabulary-ielts" ? "ielts" : "toeic", store.read(), tools, wordFilter, wordSource);
        case "flashcards":
          return studyWords.length ? flashView(studyWords[cardIndex], cardIndex, studyWords.length, flipped, requestedExam ?? "all", dueOnly, tools) : studyEmpty(dueOnly, tools);
        case "vocab-quiz":
          return studyWords.length ? quizView(studyWords, cardIndex, selected, quizCorrect, tools) : studyEmpty(dueOnly, tools);
        default:
          return undefined;
      }
    },
  };
}
