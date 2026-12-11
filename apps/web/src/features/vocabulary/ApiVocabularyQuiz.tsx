"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { getReadVocabularyQuizAudioUrl, readVocabularyQuiz, startVocabularyQuiz, submitVocabularyAnswer } from "@/shared/api/generated/dailyEnglish";
import type { ExamType, VocabularyAnswerResult, VocabularyQuiz, VocabularyQuizExercisesItem, VocabularyQuizMode } from "@/shared/api/generated/model";
import { XpBreakdown } from "@/shared/ui/XpBreakdown";
import { StudyStatus } from "./StudyPage";
import { memory, modes, reviewDate, studyHref, vocabularyRoot, type WordFilters } from "./study-options";
import { useStudyRequest } from "./use-study-request";

type QuizProps = { exam: ExamType; filters: WordFilters; mode: VocabularyQuizMode; sessionId?: string; review: boolean; setId?: string };

export function ApiVocabularyQuiz({ exam, filters, mode, sessionId, review, setId }: QuizProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<VocabularyQuizMode>(mode);
  const start = () => router.push(`${studyHref("quiz", exam, filters, selected, setId)}&session=${crypto.randomUUID()}`);
  const primary = exam === "ielts" ? "btn-red" : "btn-primary";
  return <div className={exam === "ielts" ? "ielts-exam" : undefined}>
    <div className="page-actions vocabulary-study-nav"><Link className="btn" href={setId ? `${vocabularyRoot}/sets/${setId}` : `${vocabularyRoot}/${exam}`}>
      {setId ? "Về bộ từ" : "Về thư viện"}</Link></div>
    {sessionId ? review ? <QuizReview sessionId={sessionId} primary={primary} /> :
      <QuizSession key={sessionId} sessionId={sessionId} exam={exam} filters={filters} mode={mode} primary={primary} setId={setId} /> :
      <section className="card quiz-card"><h1>{setId ? `Ôn bộ từ ${exam.toUpperCase()}` : `Kiểm tra từ vựng ${exam.toUpperCase()}`}</h1>
        {setId && <p>Các từ được đưa vào bài ôn sẽ được lưu vào thư viện cá nhân.</p>}
        <fieldset className="vocabulary-quiz-modes"><legend>Chọn dạng kiểm tra</legend>
          {Object.entries(modes).map(([value, [title, description]]) => <label key={value} className="quiz-option">
            <input type="radio" name="mode" value={value} checked={selected === value} onChange={() => setSelected(value as VocabularyQuizMode)} />
            <span><strong>{title}</strong><small>{description}</small></span>
          </label>)}
        </fieldset>
        <button className={`btn ${primary}`} type="button" onClick={start}>{setId ? "Bắt đầu ôn" : "Bắt đầu kiểm tra"}</button>
      </section>}
  </div>;
}

function correctLabel(exercise: VocabularyQuizExercisesItem, result: VocabularyAnswerResult) {
  return exercise.options.length ? exercise.options[Number(result.correctAnswer)] : result.correctAnswer;
}

function QuizReview({ sessionId, primary }: { sessionId: string; primary: string }) {
  const read = useCallback((options: RequestInit) => readVocabularyQuiz(sessionId, options), [sessionId]);
  const loaded = useStudyRequest<VocabularyQuiz>(read, 200);
  if (!loaded.data) return <StudyStatus error={loaded.error} retry={loaded.retry} />;
  const rewards = loaded.data.exercises.flatMap(exercise => exercise.result?.rewards ?? []);
  return <section className="card quiz-card"><h1>Kết quả kiểm tra từ vựng {loaded.data.exam.toUpperCase()}</h1>
    <p>{modes[loaded.data.mode][0]}</p>
    {loaded.data.exercises.map((exercise, index) => <p key={exercise.exerciseId}><strong>{exercise.lemma ?? `Câu ${index + 1}`}</strong>
      {" · "}{exercise.result ? `${exercise.result.correct ? "Đúng" : "Sai"} · ${correctLabel(exercise, exercise.result)} · +${exercise.result.awardedXp} XP` : "Chưa trả lời"}</p>)}
    <XpBreakdown rewards={rewards} />
    <Link className={`btn ${primary}`} href="/app/progress">Về Tiến bộ</Link>
  </section>;
}

function QuizSession({ sessionId, exam, filters, mode, primary, setId }: Omit<QuizProps, "review" | "sessionId"> & { sessionId: string; primary: string }) {
  const { due, source, memoryStatus, reviewMistakes } = filters;
  const open = useCallback((options: RequestInit) => startVocabularyQuiz({ sessionId, exam, dueOnly: due ?? false,
    source, memoryStatus, reviewMistakes, mode, setId }, options), [exam, sessionId, due, source, memoryStatus, reviewMistakes, mode, setId]);
  const loaded = useStudyRequest<VocabularyQuiz>(open, 201);
  const [results, setResults] = useState<Record<string, VocabularyAnswerResult>>({});
  const [next, setNext] = useState<number>();
  if (!loaded.data) return <StudyStatus error={loaded.error} retry={loaded.retry} />;
  const exercises = loaded.data.exercises;
  const answerFor = (exercise: VocabularyQuizExercisesItem) => results[exercise.exerciseId] ?? exercise.result;
  const firstUnanswered = exercises.findIndex(exercise => !answerFor(exercise));
  const index = next ?? (firstUnanswered === -1 ? exercises.length : firstUnanswered);
  const exercise = exercises[index];
  const settings = studyHref("quiz", exam, filters, mode, setId);

  if (!exercises.length) return <section className="card quiz-card"><h1>Chưa có từ cho dạng kiểm tra này</h1>
    <p>{setId ? "Hãy chọn một dạng kiểm tra khác cho bộ từ này." : "Hãy lưu từ trong bài đã nộp hoặc chọn dạng kiểm tra và bộ lọc khác."}</p>
    <div className="page-actions">
      <Link className="btn" href={settings}>Đổi dạng kiểm tra</Link>
      <Link className={`btn ${primary}`} href={studyHref("quiz", exam)}>Kiểm tra mọi từ đã lưu</Link>
    </div>
  </section>;
  if (!exercise) {
    const graded = exercises.map(answerFor);
    return <section className="card quiz-card"><h1>Hoàn thành kiểm tra</h1>
      <p>Đúng {graded.filter(result => result?.correct).length}/{exercises.length} câu · +{graded.reduce((xp, result) => xp + (result?.awardedXp ?? 0), 0)} XP</p>
      <XpBreakdown rewards={graded.flatMap(result => result?.rewards ?? [])} />
      <div className="page-actions">
        <Link className="btn" href={settings}>Làm bài khác</Link>
        <Link className={`btn ${primary}`} href="/app/progress">Xem tiến bộ</Link>
      </div>
    </section>;
  }

  return <QuizQuestion key={exercise.exerciseId} exercise={exercise} quizId={sessionId} mode={mode} index={index} total={exercises.length}
    primary={primary} marked={answerFor(exercise)} onStatusConflict={() => { setNext(undefined); loaded.retry(); }}
    onGraded={result => { setResults(previous => ({ ...previous, [exercise.exerciseId]: result })); setNext(index); }}
    onContinue={() => setNext(index + 1)} />;
}

function QuizQuestion({ exercise, quizId, mode, index, total, primary, marked, onGraded, onContinue, onStatusConflict }: {
  exercise: VocabularyQuizExercisesItem; quizId: string; mode: VocabularyQuizMode; index: number; total: number; primary: string;
  marked: VocabularyAnswerResult | null; onGraded: (result: VocabularyAnswerResult) => void;
  onContinue: () => void; onStatusConflict: () => void;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(answer: string) {
    if (busy || marked) return;
    setBusy(true);
    setProblem("");
    try {
      const response = await submitVocabularyAnswer({ wordId: exercise.wordId, exerciseId: exercise.exerciseId, answer },
        { signal: AbortSignal.timeout(10000) });
      if (response.status === 401) {
        router.replace(`/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      if (response.status === 409) { onStatusConflict(); return; }
      if (response.status === 400) { setProblem("Câu trả lời không hợp lệ. Hãy kiểm tra lại."); return; }
      if (response.status !== 200) throw Error("grading");
      onGraded(response.data);
    } catch {
      setProblem("Chưa nhận được kết quả. Vui lòng gửi lại đáp án.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="card quiz-card"><span className="quiz-kicker">Câu {index + 1}/{total} · {modes[mode][0]}</span>
    <h1>{exercise.prompt ?? exercise.lemma ?? "Nghe đoạn phát âm"}</h1>
    {mode === "choose-meaning" && <p className="quiz-context">{exercise.phonetic}</p>}
    {exercise.audioUrl && <audio className="vocabulary-quiz-audio" aria-label="Phát âm từ cần chọn" controls preload="none"
      src={getReadVocabularyQuizAudioUrl(quizId, exercise.exerciseId)} onError={() => setProblem("Chưa phát được audio. Hãy tải lại trang để thử lại.")} />}
    {exercise.options.length > 0 ? <div className="quiz-options">{exercise.options.map((option, position) => {
      const id = String(position);
      return <button key={id} type="button" disabled={busy || Boolean(marked)}
        className={`quiz-option ${marked?.correctAnswer === id ? "correct" : marked?.answer === id ? "wrong" : ""}`}
        onClick={() => void submit(id)}><span className="answer-key">{String.fromCharCode(65 + position)}</span><span>{option}</span></button>;
    })}</div> : <form className="vocabulary-quiz-answer" onSubmit={event => { event.preventDefault(); if (text.trim()) void submit(text); }}>
      <label htmlFor="vocabulary-word-answer">Đáp án của bạn</label>
      <div className="page-actions">
        <input id="vocabulary-word-answer" lang="en" value={marked?.answer ?? text} onChange={event => setText(event.target.value)}
          maxLength={120} autoComplete="off" spellCheck={false} required disabled={busy || Boolean(marked)} />
        {!marked && <button className={`btn ${primary}`} type="submit" disabled={busy || !text.trim()}>Kiểm tra đáp án</button>}
      </div>
    </form>}
    <div className="page-actions vocabulary-quiz-feedback">
      {busy && <span role="status">Đang chấm…</span>}
      {problem && <span role="alert">{problem}</span>}
      {marked && <><span role="status">{marked.correct ? "Chính xác" : `Đáp án: ${correctLabel(exercise, marked)}`}
        {` · ${memory[marked.newMemoryStatus][0]} · Ôn lại ${reviewDate(marked.dueAt)} · +${marked.awardedXp} XP`}</span>
        <button className={`btn ${primary}`} type="button" onClick={onContinue}>{index + 1 === total ? "Xem kết quả" : "Câu tiếp theo"}</button></>}
    </div>
  </section>;
}
