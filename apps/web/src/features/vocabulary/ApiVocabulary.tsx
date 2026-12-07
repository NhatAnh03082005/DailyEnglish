"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { listVocabularyWords, readVocabularyQuiz, startVocabularyQuiz, submitVocabularyAnswer } from "@/shared/api/generated/dailyEnglish";
import type { MemoryStatus, SavedWord, VocabularyAnswerResult, VocabularyQuiz } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";
import { StudyPage, StudyStatus } from "./StudyPage";
import { useStudyRequest } from "./use-study-request";

const root = "/app/vocabulary";
const library = `${root}/toeic`;
const flashcards = `${root}/flashcards?exam=toeic`;
const quiz = `${root}/quiz?exam=toeic`;
const toeic = (init: RequestInit) => listVocabularyWords({ exam: "toeic" }, init);
const memory: Record<MemoryStatus, [string, string]> = {
  new: ["Chưa học", "violet"], learning: ["Đang học", "gold"],
  remembered: ["Đã nhớ", "toeic"], mastered: ["Thành thạo", "green"],
};
type Viewer = Parameters<typeof StudyPage>[0]["viewer"];

function pronunciation(lemma: string) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(lemma);
  line.lang = "en-US";
  window.speechSynthesis.speak(line);
}

export function ApiVocabularyHub({ viewer }: { viewer: Viewer }) {
  const words = useStudyRequest<SavedWord[]>(toeic, 200);
  const due = words.data?.filter(word => word.isDue).length;
  return <StudyPage viewer={viewer} active="vocabulary" pageClass="vocab-hub-page vocab-hub-showcase">
    <header className="page-head vocab-hub-head"><div><p className="eyebrow">Học từ vựng</p><h1>Chọn bộ từ muốn học</h1>
      <p>Ôn từ đến hạn và ghi nhớ từ trong ngữ cảnh.</p></div>
      <Link className="btn btn-violet" href={flashcards + "&due=1"}>{due === undefined ? "Ôn từ đến hạn" : `Ôn ${due} từ đến hạn`}</Link>
    </header>
    <div className="action-panel vocab-set-panel vocab-set-panel-expanded">
      <article className="action-card vocab-set-card toeic-set"><span className="action-icon"><Icon name="book" /></span>
        <h2>Từ vựng TOEIC</h2><p>{words.data ? `${words.data.length} từ đã lưu · ${due} từ đến hạn` : "Từ vựng cá nhân từ bài luyện TOEIC."}</p>
        <div className="action-options"><Link className="choice-pill" href={library}>Mở thư viện</Link><Link className="choice-pill" href={quiz}>Kiểm tra nhanh</Link>
          <Link className="choice-pill" href={flashcards}>Flashcard</Link></div>
      </article>
      <article className="action-card vocab-set-card ielts-set"><span className="action-icon"><Icon name="book" /></span>
        <h2>Từ vựng IELTS</h2><p>Từ học thuật và các chủ đề Reading · Bộ từ mẫu</p>
        <div className="action-options"><Link className="choice-pill" href={root + "/ielts"}>Mở thư viện</Link>
          <Link className="choice-pill" href={root + "/quiz?exam=ielts"}>Kiểm tra nhanh</Link>
          <Link className="choice-pill" href={root + "/flashcards?exam=ielts"}>Flashcard</Link></div>
      </article>
    </div>
  </StudyPage>;
}

export function ApiVocabularyLibrary({ viewer }: { viewer: Viewer }) {
  const words = useStudyRequest<SavedWord[]>(toeic, 200);
  const [filter, setFilter] = useState("all");
  const all = words.data ?? [];
  const due = all.filter(word => word.isDue).length;
  const remembered = all.filter(word => word.memoryStatus === "remembered" || word.memoryStatus === "mastered").length;
  const mastered = all.filter(word => word.memoryStatus === "mastered").length;
  const visible = all.filter(word => filter === "all" || filter === "mistakes" || (filter === "due" ? word.isDue : word.memoryStatus === filter));

  return <StudyPage viewer={viewer} active="vocabulary"><div className="vocab-page toeic-library">
    <header className="page-head"><div><p className="eyebrow">Thư viện cá nhân</p><h1>Từ vựng TOEIC</h1>
      {words.data && <p>{all.length} từ đã lưu · {due} từ đến hạn</p>}</div>
      <div className="page-actions"><Link className="btn btn-primary" href={flashcards}>Flashcard</Link>
        <Link className="btn" href={quiz}>Kiểm tra nhanh</Link></div>
    </header>
    {!words.data ? <StudyStatus error={words.error} retry={words.retry} /> : <>
      <section className="vocab-summary">
        <div className="card vocab-main-stat"><div className="vocab-ring" style={{ background: `conic-gradient(var(--toeic) ${all.length ? remembered / all.length * 100 : 0}%, #e3ebf5 0)` }} />
          <div className="vocab-goal-copy"><span className="tag toeic">Tiến độ ôn</span><h2>{remembered} / {all.length} từ đã nhớ</h2></div></div>
        <div className="card compact-stat"><strong>{due}</strong><span>Đến hạn</span></div>
        <div className="card compact-stat"><strong>{mastered}</strong><span>Thành thạo</span></div>
      </section>
      <div className="card toolbar vocab-toolbar"><div className="tabs">{[["all", "Tất cả"], ["due", "Đến hạn"], ["mistakes", "Từ câu sai"], ["mastered", "Thành thạo"]].map(([value, title]) =>
        <button key={value} type="button" aria-pressed={filter === value} className={`tab ${filter === value ? "active" : ""}`} onClick={() => setFilter(value)}>{title}</button>)}</div></div>
      <div className="mock-table-scroll" tabIndex={0} role="region" aria-label="Bảng từ vựng TOEIC">
        <section className="card vocab-list-card">
          <div className="vocab-list-head"><span>Từ vựng</span><span>Nghĩa</span><span>Nguồn</span><span>Bộ từ</span><span>Trạng thái</span></div>
          {visible.map(word => <div className="vocab-row" key={word.id}>
            <div className="word-cell"><button className="sound-btn" aria-label={`Nghe phát âm ${word.lemma}`} type="button" onClick={() => pronunciation(word.lemma)}><Icon name="volume" /></button>
              <div><strong>{word.lemma}</strong><small>{word.phonetic}</small></div></div>
            <div className="meaning-cell">{word.meaning}<div><small>{word.context}</small></div></div>
            <div className="source-cell"><Link href={`/app/attempts/${word.sourceAttemptId}/mistakes?source=api#question-${word.sourceQuestionId}`}>{word.sourceTitle}</Link></div>
            <span className="tag toeic">TOEIC</span><span className={`tag ${memory[word.memoryStatus][1]}`}>{memory[word.memoryStatus][0]}</span>
          </div>)}
          {!visible.length && <p className="card-pad">Chưa có từ trong bộ lọc này. <Link href="/app/practice?exam=toeic&part=5">Luyện Part 5</Link></p>}
        </section>
      </div>
    </>}
  </div></StudyPage>;
}

export function ApiFlashcards({ due }: { due: boolean }) {
  const get = useCallback((options: RequestInit) => listVocabularyWords({ exam: "toeic", due }, options), [due]);
  const words = useStudyRequest<SavedWord[]>(get, 200);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const word = words.data?.[index];
  function step(next: number) { setIndex(next); setFlipped(false); }
  return <main className="study-page"><div className="page-actions"><Link className="btn" href={library}>Về thư viện</Link></div>
    {!words.data ? <StudyStatus error={words.error} retry={words.retry} /> : !word ? <p className="card card-pad">Chưa có từ để ôn.</p> :
      <div className="flash-stage">
        <div className="flash-meta">{due ? "Ôn từ đến hạn" : "Flashcard TOEIC"} · {index + 1}/{words.data.length}</div>
        <article className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped(!flipped)}>
          <div className="flashcard-inner"><div className="flash-face flash-front" aria-hidden={flipped}>
            <span className="word-type">TOEIC Part 5</span><h1>{word.lemma}</h1><div className="phonetic">{word.phonetic}</div>
            <button type="button" className="flash-audio" tabIndex={flipped ? -1 : 0} aria-label={`Nghe phát âm ${word.lemma}`}
              onClick={event => { event.stopPropagation(); pronunciation(word.lemma); }}><Icon name="volume" /></button>
          </div><div className="flash-face flash-back" aria-hidden={!flipped}>
            <h2>{word.meaning}</h2><p>{word.context}</p>
          </div></div>
        </article>
        <div className="page-actions mock-study-actions"><button type="button" className="btn" disabled={index === 0} onClick={() => step(index - 1)}>Từ trước</button>
          <button type="button" className="btn" aria-pressed={flipped} onClick={() => setFlipped(!flipped)}>Lật thẻ</button>
          <button type="button" className="btn btn-primary" disabled={index + 1 === words.data.length} onClick={() => step(index + 1)}>Từ tiếp theo</button>
          <Link className="btn" href={quiz + (due ? "&due=1" : "")}>Kiểm tra bộ từ</Link></div>
      </div>}
  </main>;
}

export function ApiQuiz({ sessionId, due, review }: { sessionId?: string; due: boolean; review: boolean }) {
  const router = useRouter();
  const target = quiz + (due ? "&due=1" : "");
  const start = () => router.replace(`${target}&session=${crypto.randomUUID()}`);
  return <main className="study-page">
    <div className="page-actions"><Link className="btn" href={library}>Về thư viện</Link></div>
    {sessionId ? review ? <QuizReview sessionId={sessionId} /> : <QuizSession key={sessionId} sessionId={sessionId} due={due} restart={start} /> :
      <section className="card quiz-card"><h1>Kiểm tra từ vựng TOEIC</h1><p>Chọn nghĩa đúng của các từ đã lưu.</p>
        <button className="btn btn-primary" type="button" onClick={start}>Bắt đầu kiểm tra</button></section>}
  </main>;
}

function QuizReview({ sessionId }: { sessionId: string }) {
  const read = useCallback((options: RequestInit) => readVocabularyQuiz(sessionId, options), [sessionId]);
  const loaded = useStudyRequest<VocabularyQuiz>(read, 200);
  if (!loaded.data) return <StudyStatus error={loaded.error} retry={loaded.retry} />;
  return <section className="card quiz-card"><h1>Kết quả kiểm tra từ vựng</h1>
    {loaded.data.exercises.map(exercise => <p key={exercise.exerciseId}><strong>{exercise.lemma}</strong>
      {" · "}{exercise.result ? `${exercise.result.correct ? "Đúng" : "Sai"} · ${exercise.options[Number(exercise.result.correctAnswer)]} · +${exercise.result.awardedXp} XP` : "Chưa trả lời"}</p>)}
    <Link className="btn btn-primary" href="/app/progress">Về Tiến bộ</Link>
  </section>;
}

function QuizSession({ sessionId, due, restart }: { sessionId: string; due: boolean; restart: () => void }) {
  const router = useRouter();
  const open = useCallback((options: RequestInit) => startVocabularyQuiz({ sessionId, exam: "toeic", dueOnly: due }, options), [sessionId, due]);
  const loaded = useStudyRequest<VocabularyQuiz>(open, 201);
  const [results, setResults] = useState<Record<string, VocabularyAnswerResult>>({});
  const [next, setNext] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<string>();
  const [problem, setProblem] = useState("");
  if (!loaded.data) return <StudyStatus error={loaded.error} retry={loaded.retry} />;
  const exercises = loaded.data.exercises;
  const answerFor = (exercise: (typeof exercises)[number]) => results[exercise.exerciseId] ?? exercise.result;
  const firstUnanswered = exercises.findIndex(exercise => !answerFor(exercise));
  const index = next ?? (firstUnanswered === -1 ? exercises.length : firstUnanswered);
  const exercise = exercises[index];
  const marked = exercise ? answerFor(exercise) : null;

  async function submit(answer: string) {
    setBusy(true); setProblem(""); setChoice(answer);
    try {
      const response = await submitVocabularyAnswer({ wordId: exercise.wordId, exerciseId: exercise.exerciseId, answer },
        { signal: AbortSignal.timeout(10000) });
      if (response.status === 401) {
        router.replace(`/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      if (response.status === 409) {
        setChoice(undefined);
        setNext(undefined);
        loaded.retry();
        return;
      }
      if (response.status !== 200) throw Error("grading");
      setNext(index);
      setResults(previous => ({ ...previous, [exercise.exerciseId]: response.data }));
      setChoice(undefined);
    } catch { setProblem("Chưa xác nhận được kết quả. Gửi lại cùng đáp án để kiểm tra."); }
    finally { setBusy(false); }
  }

  if (!exercises.length) return <section className="card quiz-card"><h1>Chưa có từ để kiểm tra</h1><p>Hãy lưu từ trong phần câu sai của bài TOEIC Part 5.</p></section>;
  if (!exercise) {
    const graded = exercises.map(answerFor);
    return <section className="card quiz-card"><h1>Hoàn thành kiểm tra</h1>
      <p>Đúng {graded.filter(result => result?.correct).length}/{exercises.length} câu · +{graded.reduce((xp, result) => xp + (result?.awardedXp ?? 0), 0)} XP</p>
      <div className="page-actions"><button type="button" className="btn" onClick={restart}>Làm lại</button><Link className="btn btn-primary" href="/app/progress">Xem tiến bộ</Link></div>
    </section>;
  }
  return <section className="card quiz-card"><span className="quiz-kicker">Câu {index + 1}/{exercises.length} · Chọn nghĩa đúng</span>
    <h1>{exercise.lemma}</h1><p className="quiz-context">{exercise.phonetic}</p>
    <div className="quiz-options">{exercise.options.map((option, position) => {
      const id = String(position);
      return <button key={id} type="button" disabled={busy || Boolean(marked) || (choice !== undefined && choice !== id)}
        className={`quiz-option ${marked?.correctAnswer === id ? "correct" : marked?.answer === id ? "wrong" : ""}`}
        onClick={() => void submit(id)}><span className="answer-key">{String.fromCharCode(65 + position)}</span><span>{option}</span></button>;
    })}</div>
    <div className="page-actions">
      {problem && <span role="alert">{problem}</span>}
      {marked && <><span role="status">{marked.correct ? "Chính xác" : `Đáp án: ${exercise.options[Number(marked.correctAnswer)]}`} · {memory[marked.newMemoryStatus][0]} · +{marked.awardedXp} XP</span>
        <button className="btn btn-primary" type="button" onClick={() => { setNext(index + 1); setChoice(undefined); }}>{index + 1 === exercises.length ? "Xem kết quả" : "Câu tiếp theo"}</button></>}
    </div>
  </section>;
}
