"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getAttemptResult, listAttemptMistakes, saveVocabularyWord } from "@/shared/api/generated/dailyEnglish";
import type { AttemptResult, Mistake, SaveAnswerRequest } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";

import { partFiveHref, usePartFive } from "./use-part-five";

const catalog = "/app/practice?exam=toeic&part=5";

export function PartFiveReading({ id, accountId }: { id: string; accountId: string }) {
  const { state, runner } = usePartFive(id, accountId);
  const [index, setIndex] = useState(0);
  const [flags, setFlags] = useState<number[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [writing, setWriting] = useState(false);
  const snapshot = state.snapshot;
  if (!snapshot) return <main className="study-page"><div className="card card-pad">
    <p role="status">{state.status}</p><button className="btn" type="button" onClick={() => void runner?.retry()}>Thử lại</button>
    {" "}<Link href={catalog}>Về thư viện</Link>
  </div></main>;

  const question = snapshot.questions[index] ?? snapshot.questions[0];
  const pending = state.draft.pending.filter(item => item.mutation.questionId === question.id);
  const conflict = pending.find(item => item.conflict)?.conflict;
  const displayed = {
    ...state.saved, ...Object.fromEntries(state.draft.pending.map(item => [item.mutation.questionId, item.mutation.answer])),
  };
  const count = Object.keys(displayed).length;
  const total = snapshot.questions.length;
  const locked = Boolean(state.draft.submitKey) || state.remaining === 0 || !state.storageReady;
  const time = state.remaining === null ? "Không giới hạn" :
    `${Math.floor(state.remaining / 60).toString().padStart(2, "0")}:${(state.remaining % 60).toString().padStart(2, "0")}`;
  const labelFor = (answer?: string) => question.options.find(option => option.id === answer)?.text ?? "Bỏ trống";

  async function record(choice: SaveAnswerRequest["answer"]) {
    setWriting(true);
    try { await runner?.answer(question.id, choice); }
    finally { setWriting(false); }
  }

  return <div className="exam-shell">
    <header className="exam-top">
      <div className="exam-brand"><Link href={catalog} aria-label="Về thư viện và giữ bản nháp" className="brand-mark">D</Link>
        <div className="exam-title"><strong>{snapshot.test.title}</strong><span>Target {snapshot.targetCorrect}/{total} · {snapshot.mode === "simulation" ? "Mô phỏng" : "Luyện tập"}</span></div>
      </div>
      <span role="status" className="save-state">{state.status}</span>
      <div className="exam-time"><Icon name="clock" /><span>{time}</span></div>
      <button type="button" className="btn btn-primary" disabled={locked || writing || state.draft.pending.length > 0}
        onClick={() => setConfirm(true)}>Nộp bài</button>
    </header>
    <div className="exam-layout">
      <aside className="question-nav"><h3>Danh sách câu hỏi</h3><p>{count}/{total} câu đã trả lời</p>
        <div className="question-grid">{snapshot.questions.map((q, i) =>
          <button key={q.id} type="button" className={`qnum ${displayed[q.id] ? "done" : ""} ${index === i ? "active" : ""} ${flags.includes(i) ? "flagged" : ""}`}
            aria-label={`Câu ${q.order}`} aria-current={index === i} onClick={() => setIndex(i)}>{q.order}</button>)}</div>
      </aside>
      <main className="exam-content"><div className="exam-workspace mock-exam-workspace">
        <article className="card question-card">
          <div className="question-count">Câu {question.order} / {total}</div>
          <div className="section-title"><h2>{question.prompt}</h2>
            <button type="button" className="btn" aria-pressed={flags.includes(index)}
              onClick={() => setFlags(flags.includes(index) ? flags.filter(item => item !== index) : [...flags, index])}>{flags.includes(index) ? "Bỏ dấu" : "Đánh dấu"}</button>
          </div>
          <div className="answers">{question.options.map(option =>
            <button type="button" key={option.id} disabled={locked || writing || Boolean(conflict)} aria-pressed={displayed[question.id] === option.id}
              className={`answer ${displayed[question.id] === option.id ? "selected" : ""}`}
              onClick={() => void record(option.id as SaveAnswerRequest["answer"])}><span className="answer-key">{option.label}</span><span>{option.text}</span></button>)}</div>
          {conflict && <div className="card card-pad" role="group" aria-label="Xung đột đáp án">
            <p>{conflict.message}</p>
            <p>Trên máy chủ <strong>{labelFor(conflict.serverAnswer?.answer)}</strong></p>
            <p>Bản nháp của bạn <strong>{labelFor(displayed[question.id])}</strong></p>
            <div className="question-actions">
              <button type="button" className="btn" onClick={() => void runner?.resolve(question.id, false)}>Dùng đáp án máy chủ</button>
              <button type="button" className="btn btn-primary" onClick={() => void runner?.resolve(question.id, true)}>Giữ bản nháp</button>
            </div>
          </div>}
          <div className="question-actions">
            <button type="button" className="btn" onClick={() => setIndex(index - 1)} disabled={!index}>Câu trước</button>
            {state.draft.pending.length > 0 && <button type="button" className="btn" onClick={() => void runner?.retry()}>Thử đồng bộ</button>}
            <button type="button" className="btn btn-primary" onClick={() => setIndex(index + 1)} disabled={index >= total - 1}>Câu tiếp theo</button>
          </div>
        </article>
      </div></main>
    </div>
    {confirm && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="submit-title">
      <h2 id="submit-title">Nộp bài</h2>
      <p>{count === total ? "Bạn đã trả lời toàn bộ câu hỏi." : `Bạn còn ${total - count} câu chưa trả lời.`}</p>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={() => setConfirm(false)}>Quay lại</button>
        <button type="button" className="btn btn-primary" disabled={locked || writing || state.draft.pending.length > 0}
          onClick={() => { setConfirm(false); void runner?.submit(); }}>Xác nhận nộp bài</button>
      </div>
    </section></div>}
  </div>;
}

export function PartFiveReview({ id, screen }: { id: string; screen: "results" | "mistakes" }) {
  const router = useRouter();
  const [data, setData] = useState<AttemptResult | Mistake[]>();
  const [message, setMessage] = useState("Đang tải…");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) };
    const request = screen === "results" ? getAttemptResult(id, options) : listAttemptMistakes(id, options);
    void request.then(response => {
      if (controller.signal.aborted) return;
      if (response.status === 200) setData(response.data);
      else if (response.status === 401) router.replace(`/login?returnTo=${encodeURIComponent(partFiveHref(id, screen))}`);
      else if (Number(response.status) === 409) setMessage("Bài chưa được nộp.");
      else if (Number(response.status) === 404) setMessage("Không tìm thấy bài làm.");
      else setMessage("Chưa tải được dữ liệu. Hãy thử lại.");
    }).catch(() => { if (!controller.signal.aborted) setMessage("Chưa tải được dữ liệu. Hãy thử lại."); });
    return () => controller.abort();
  }, [id, screen, retry, router]);

  return <main className={`study-page page ${screen === "results" ? "results-page toeic-results" : "mistakes-page"}`}><div className="page-inner">
    <header className="page-head">
      <div><p className="eyebrow">TOEIC Part 5</p><h1>{screen === "results" ? "Kết quả bài làm" : "Xem lại câu sai"}</h1></div>
      <div className="question-actions"><Link className="btn" href={catalog}>Về thư viện</Link>
        <Link className="btn btn-primary" href={partFiveHref(id, screen === "results" ? "mistakes" : "results")}>{screen === "results" ? "Xem câu sai" : "Xem kết quả"}</Link></div>
    </header>
    {!data ? <section className="card card-pad"><p role="status">{message}</p>
      <button type="button" className="btn" onClick={() => setRetry(retry + 1)}>Tải lại</button>{" "}
      <Link className="btn" href={partFiveHref(id, "reading")}>Mở bài làm</Link>
    </section> : Array.isArray(data) ? <>
      {data.length === 0 && <div className="card card-pad">Bạn đã trả lời đúng tất cả các câu.</div>}
      {data.map(item => <article className="card card-pad" key={item.questionId} id={`question-${item.questionId}`}>
        <p className="eyebrow">Câu {item.order}</p><h2>{item.prompt}</h2>
        <p>Bạn chọn <strong>{item.selectedAnswer ? `${item.selectedAnswer}. ${item.selectedText}` : "Bỏ trống"}</strong></p>
        <p>Đáp án đúng <strong>{item.correctAnswer}. {item.correctText}</strong></p><p>{item.explanation}</p>
        {item.vocabularyLemma && <SaveMistakeWord id={id} questionId={item.questionId} lemma={item.vocabularyLemma} alreadySaved={item.vocabularySaved} />}
      </article>)}
    </> : <section className="card result-hero">
      <div className="score-ring" style={{ background: `conic-gradient(var(--toeic) ${data.correctCount / data.totalCount * 100}%, #e3ebf5 0)` }}>
        <div className="score-value"><strong>{data.correctCount}/{data.totalCount}</strong><span>câu đúng</span></div>
      </div>
      <div className="result-copy"><h2>{data.test.title}</h2><p>{data.targetMet ? "Bạn đã đạt mục tiêu." : "Bạn chưa đạt mục tiêu."}</p>
        <div className="target-row"><span className="target-chip">Target {data.targetCorrect}/{data.totalCount}</span>
          <span className="target-chip">+{data.awardedXp} XP</span></div>
      </div>
    </section>}
  </div></main>;
}

function SaveMistakeWord({ id, questionId, lemma, alreadySaved }: { id: string; questionId: string; lemma: string; alreadySaved: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(alreadySaved ? "saved" : "idle");
  async function saveWord() {
    setStatus("saving");
    try {
      const response = await saveVocabularyWord({ lemma, sourceQuestionId: questionId, sourceAttemptId: id, exam: "toeic" },
        { signal: AbortSignal.timeout(10000) });
      if (response.status === 401) {
        router.replace(`/login?returnTo=${encodeURIComponent(partFiveHref(id, "mistakes"))}`);
        return;
      }
      setStatus(response.status === 201 ? "saved" : "error");
    } catch { setStatus("error"); }
  }
  return <div className="page-actions">
    <button type="button" className="btn btn-primary" onClick={() => void saveWord()} disabled={status === "saving" || status === "saved"}>
      {status === "saving" ? "Đang lưu…" : status === "saved" ? `Đã lưu ${lemma}` : `Lưu từ ${lemma}`}
    </button>
    {status === "saved" && <Link className="btn" href="/app/vocabulary/toeic">Mở thư viện</Link>}
    {status === "error" && <span role="alert">Chưa lưu được từ. Hãy thử lại.</span>}
  </div>;
}
