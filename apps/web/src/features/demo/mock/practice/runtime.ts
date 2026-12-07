import { routes } from "@/shared/lib/routes";

import type { DemoScreen, DemoState } from "../../demo-routes";
import { examView, missingAttempt, submitConfirmation } from "../../screens/AttemptScreen";
import { mistakesView } from "../../screens/MistakesScreen";
import { resultView } from "../../screens/ResultsScreen";
import type { ViewTools } from "../../view-helpers";
import type { MockHost } from "../host";
import { speak } from "../speech";
import type { Exam } from "../types";
import { attemptQuestions, attemptScore, examRoute, finalizeAttempt, newAttempt, type Attempt } from "./attempts";
import { questionsFor, type Skill } from "./questions";

type CatalogTest = {
  title: string;
  runner: Skill;
  status: string;
  saved?: boolean;
  questions: number;
  time: string;
};

function durationFrom(value: string | undefined) {
  if (!value || value.startsWith("Không giới hạn")) return null;
  const hours = Number(value.match(/(\d+)\s*giờ/)?.[1] ?? 0);
  const minutes = Number(value.match(/(\d+)\s*phút/)?.[1] ?? 0);
  return (hours * 60 + minutes || 5) * 60_000;
}

export function createPracticeMock(host: MockHost, attemptId: string | undefined, saveWords: (terms: string[], fromMistake: boolean) => void) {
  const { root, store, screen, navigate, redraw, showToast, dialog, icon, hasLocalStorage } = host;
  let mistakeFilter = "all";
  let mistakeSort = "original";
  let audioPlaying = false;
  let redirected = false;

  const currentAttempt = () => attemptId ? store.read().attempts[attemptId] : undefined;
  const draftFor = (exam: Exam) => Object.values(store.read().attempts).reverse().find((attempt) =>
    attempt.exam === exam && !attempt.submittedAt && (attempt.duration === null || attempt.startedAt + attempt.duration > Date.now()));

  function updateAttempt(id: string, update: (attempt: Attempt) => void) {
    store.update((data) => {
      const attempt = data.attempts[id];
      if (attempt && !attempt.submittedAt) update(attempt);
    });
  }

  function submit(attempt: Attempt) {
    store.update((data) => finalizeAttempt(data, attempt.id));
    navigate(examRoute(attempt, "results"));
  }

  function stopAudio() {
    audioPlaying = false;
    window.speechSynthesis?.cancel();
  }

  function updateClock(attempt: Attempt | undefined) {
    const clock = root.querySelector("[data-mock-clock]");
    if (!clock || !attempt) return;
    if (attempt.duration === null) { clock.textContent = "Không giới hạn"; return; }
    const remaining = Math.max(0, Math.ceil((attempt.startedAt + attempt.duration - Date.now()) / 1000));
    clock.textContent = `${Math.floor(remaining / 60).toString().padStart(2, "0")}:${(remaining % 60).toString().padStart(2, "0")}`;
    return remaining;
  }

  function attemptAction(action: string, value: string, attempt: Attempt) {
    const list = attemptQuestions(attempt);
    const index = attempt.index;
    const question = list[index] ?? list[0];
    const wrong = list.map((item, number) => item.correct === attempt.answers[number] ? -1 : number).filter((number) => number !== -1);
    switch (action) {
      case "answer":
        updateAttempt(attempt.id, (entry) => { entry.answers[index] = Number(value); });
        break;
      case "step":
      case "question":
        stopAudio();
        updateAttempt(attempt.id, (entry) => {
          const next = action === "step" ? index + Number(value) : Number(value);
          entry.index = Math.min(list.length - 1, Math.max(0, next));
        });
        break;
      case "flag":
        updateAttempt(attempt.id, (entry) => {
          entry.flags = entry.flags.includes(index) ? entry.flags.filter((flag) => flag !== index) : [...entry.flags, index];
        });
        break;
      case "audio":
        if (audioPlaying) stopAudio();
        else if (!window.speechSynthesis) showToast("Trình duyệt này không hỗ trợ đọc audio mẫu.");
        else if (question.context) {
          audioPlaying = true;
          speak(question.context, showToast, () => { audioPlaying = false; decorate(); });
        }
        decorate();
        return true;
      case "leave":
        navigate(`/app/practice?exam=${attempt.exam}${attempt.exam === "toeic" && attempt.skill === "reading" ? "&part=5" : ""}`);
        return true;
      case "submit": {
        const unanswered = list.length - Object.keys(attempt.answers).length;
        dialog("Nộp bài", submitConfirmation(unanswered));
        return true;
      }
      case "confirm-submit":
        submit(attempt);
        return true;
      case "resume-current":
        navigate(examRoute(attempt, attempt.submittedAt ? "results" : attempt.skill));
        return true;
      case "mistakes":
        navigate(examRoute(attempt, "mistakes"));
        return true;
      case "retry":
      case "retry-mistakes": {
        const indexes = action === "retry-mistakes" ? wrong.map((position) => attempt.questionIndexes?.[position] ?? position) : attempt.questionIndexes;
        if (indexes?.length === 0) return true;
        const retry = newAttempt(attempt.title, attempt.exam, attempt.skill, Math.min(attempt.target, indexes?.length ?? list.length), attempt.mode, attempt.duration);
        retry.questionIndexes = indexes;
        store.update((data) => { data.attempts[retry.id] = retry; });
        navigate(examRoute(retry));
        return true;
      }
      case "save-question-word":
        saveWords([question.word], false);
        return true;
      case "mistake-word":
        if (list[Number(value)]) saveWords([list[Number(value)].word], true);
        break;
      case "save-all":
        if (wrong.length) saveWords(wrong.map((number) => list[number].word), true);
        break;
      default:
        return false;
    }
    redraw();
    return true;
  }

  function click(element: HTMLElement) {
    const action = element.dataset.mock;
    const value = element.dataset.value ?? "";
    const attempt = currentAttempt();
    if (action && attempt && attemptAction(action, value, attempt)) return true;
    if (screen === "practice" && element.dataset.action === "bookmark") {
      const title = element.closest(".test-card")?.querySelector("h3")?.textContent?.trim();
      if (!title) return false;
      const state = store.update((next) => {
        next.bookmarks = next.bookmarks.includes(title) ? next.bookmarks.filter((name) => name !== title) : [...next.bookmarks, title];
      });
      const saved = state.bookmarks.includes(title);
      element.classList.toggle("saved", saved);
      element.setAttribute("aria-pressed", String(saved));
      showToast(saved ? "Đã lưu đề" : "Đã bỏ lưu đề");
      return true;
    }
    if (screen === "practice" && element.dataset.action === "open-target") {
      const latest = Object.values(store.read().attempts).reverse().find((entry) => entry.title === element.dataset.exam);
      if (latest && !latest.submittedAt) { navigate(examRoute(latest)); return true; }
    }
    if (action !== "mistake-filter") return false;
    mistakeFilter = value;
    redraw();
    return true;
  }

  function change(select: HTMLSelectElement) {
    if (select.dataset.mockChange !== "mistake-sort") return false;
    mistakeSort = select.value;
    return true;
  }

  function decorate() {
    for (const kind of ["toeic", "ielts"] as const) {
      if (screen === "home") {
        const draft = draftFor(kind);
        const card = root.querySelector(`.${kind}-resume`);
        const title = card?.querySelector("h3");
        const summary = card?.querySelector("p");
        const label = card?.querySelector(".tag");
        const progress = card?.querySelector<HTMLElement>(".big-progress i");
        const resume = card?.querySelector("button");
        const answered = draft ? Object.keys(draft.answers).length : 0;
        const total = draft ? attemptQuestions(draft).length : 0;
        if (label) label.textContent = `${kind.toUpperCase()}${draft ? ` ${draft.skill === "reading" ? "Reading" : "Listening"}` : ""}`;
        if (title) title.textContent = draft?.title ?? `Sẵn sàng luyện ${kind.toUpperCase()}`;
        if (summary) summary.textContent = draft ? `${answered}/${total} câu đã trả lời` : "Chọn một đề mẫu để bắt đầu.";
        if (progress) progress.style.width = total ? `${answered / total * 100}%` : "0%";
        if (resume) resume.textContent = draft ? "Tiếp tục" : "Chọn bài luyện";
      }
    }
    const attempt = currentAttempt();
    const audio = root.querySelector('[data-mock="audio"]');
    if (audio) audio.innerHTML = icon(audioPlaying ? "pause" : "play", 18) + (audioPlaying ? " Dừng phát" : " Phát audio mẫu");
    const saved = root.querySelector(".exam-top .save-state");
    if (saved) saved.textContent = hasLocalStorage() ? "Đã lưu trên máy" : "Lưu tạm trong phiên";
    updateClock(attempt);
  }

  function tick() {
    const attempt = currentAttempt();
    if (!screen.startsWith("exam") || !attempt || redirected) return;
    if (attempt.submittedAt) { redirected = true; navigate(examRoute(attempt, "results")); return; }
    if (updateClock(attempt) === 0) { redirected = true; submit(attempt); }
  }

  return {
    click, change, decorate, tick, stopAudio,
    catalog(test: CatalogTest) {
      const data = store.read();
      const latest = Object.values(data.attempts).reverse().find((attempt) => attempt.title === test.title);
      const score = latest ? attemptScore(latest) : null;
      return { ...test, saved: data.bookmarks.includes(test.title),
        status: latest ? latest.submittedAt ? "done" : "progress" : "new",
        result: score ? `${score.correct}/${score.total} câu đúng` : undefined,
        progress: latest ? `${Object.keys(latest.answers).length}/${score?.total} câu` : undefined };
    },
    sampleSize: (kind: Exam, skill: Skill) => questionsFor(kind, skill).length,
    navigate(to: DemoScreen, state: DemoState) {
      if (screen === "home" && to === "mistakes") {
        const attempt = Object.values(store.read().attempts).reverse().find((entry) => entry.submittedAt);
        if (attempt) { navigate(examRoute(attempt, "mistakes")); return true; }
      }
      if (screen === "home" && (to === "exam-reading" || to === "exam-listening")) {
        const exam = to === "exam-reading" ? "ielts" : "toeic";
        const draft = draftFor(exam);
        navigate(draft ? examRoute(draft) : exam === "toeic" ? routes.practicePart5 : "/app/practice?exam=ielts");
        return true;
      }
      if ((to !== "exam-reading" && to !== "exam-listening") || screen !== "practice" || !state.attemptTitle) return false;
      const skill = to === "exam-listening" ? "listening" : "reading";
      const count = questionsFor(state.resultMode, skill).length;
      const target = Math.max(1, Math.min(count, Number(state.attemptTarget) || count));
      const attempt = newAttempt(state.attemptTitle, state.resultMode, skill, target, state.setupMode, durationFrom(state.attemptTime));
      store.update((data) => { data.attempts[attempt.id] = attempt; });
      navigate(examRoute(attempt));
      return true;
    },
    view(to: DemoScreen, tools: ViewTools) {
      const attempt = currentAttempt();
      switch (to) {
        case "exam-reading":
        case "exam-listening":
          return attempt ? examView(attempt, tools) : missingAttempt(tools);
        case "results":
        case "mistakes":
          if (!attempt?.submittedAt) return missingAttempt(tools, !!attempt);
          return to === "results" ? resultView(attempt, tools) : mistakesView(attempt, tools, mistakeSort, mistakeFilter, store.read());
        default:
          return undefined;
      }
    },
  };
}
