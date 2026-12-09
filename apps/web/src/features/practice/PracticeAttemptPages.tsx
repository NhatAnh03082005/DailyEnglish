"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";

import { getAttemptResult, getAttemptReview, retryAttemptMistakes, saveVocabularyWord } from "@/shared/api/generated/dailyEnglish";
import type { AttemptResult, AttemptReview, PracticeTestSummary, ReadingPassage, ScoreTarget } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";
import { XpBreakdown } from "@/shared/ui/XpBreakdown";

import { practiceAttemptHref, practiceScreen, type AttemptScreen } from "./attempt-links";
import { usePracticeAttempt } from "./use-practice-attempt";
import { PracticeSourceCredit } from "./PracticeSourceCredit";
import { ListeningPlayer, ListeningReview } from "./ListeningMedia";
import { AttemptVocabularyPanel } from "./AttemptVocabularyPanel";

function targetLabel(target: ScoreTarget | undefined, correct: number | null, total: number) {
  if (target?.kind === "ielts-band") return `Band ${target.value.toFixed(1)}`;
  if (target) return `${target.value} điểm`;
  return `${correct}/${total} câu đúng`;
}

function catalog(test?: PracticeTestSummary) {
  if (!test) return "/app/practice";
  if (test.selection) {
    const { scope, skill, part, questionCount, questionType } = test.selection;
    const query = new URLSearchParams({ exam: test.exam });
    const selectedSkill = skill ?? test.skill ?? (test.exam === "ielts" ? "reading" : undefined);
    if (selectedSkill) query.set("skill", selectedSkill);
    if (test.track) query.set("track", test.track);
    query.set("scope", scope);
    if (part) query.set("part", String(part));
    if (questionCount) query.set("questionCount", String(questionCount));
    if (questionType) query.set("questionType", questionType);
    return `/app/practice?${query}`;
  }
  if (test.exam === "toeic") return `/app/practice?exam=toeic&part=${test.part}`;
  if (test.skill === "listening") return `/app/practice?exam=ielts&skill=listening${test.part ? `&part=${test.part}` : ""}`;
  return `/app/practice?exam=ielts&skill=reading&track=${test.track ?? "academic"}${test.part ? `&part=${test.part}` : ""}`;
}

const questionInstructions = {
  "matching-headings": "Chọn tiêu đề phù hợp nhất với đoạn được hỏi.",
  "true-false-not-given": "Xác định phát biểu đúng, sai hoặc không được đề cập trong bài đọc.",
  "multiple-choice": "Chọn một đáp án.",
  "matching": "Chọn mục phù hợp với thông tin trong đoạn nghe.",
  "completion": null,
  "form-completion": "Form Completion · Điền thông tin vào biểu mẫu.",
  "note-completion": "Note Completion · Điền từ hoặc số vào phần ghi chú.",
};

export function PracticeAttempt({ id, accountId, screen }: { id: string; accountId: string; screen: AttemptScreen }) {
  const { state, runner } = usePracticeAttempt(id, accountId, screen);
  const [index, setIndex] = useState(0);
  const [flags, setFlags] = useState<number[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [writing, setWriting] = useState(false);
  const snapshot = state.snapshot;
  if (!snapshot) return <main className="study-page"><div className="card card-pad">
    <p role="status">{state.status}</p><button className="btn" type="button" onClick={() => void runner?.retry()}>Thử lại</button>
    {" "}<Link href={catalog()}>Về thư viện</Link>
  </div></main>;

  const question = snapshot.questions[index] ?? snapshot.questions[0];
  const ielts = snapshot.test.exam === "ielts";
  const ieltsListening = snapshot.test.skill === "listening";
  const toeicParts = !ielts && snapshot.questions[0]?.part ? snapshot.questions.flatMap((item, i) =>
    item.part && item.part !== snapshot.questions[i - 1]?.part ? [{ part: item.part, index: i }] : []) : [];
  const completion = question.questionType === "completion" || question.questionType === "form-completion" ||
    question.questionType === "note-completion";
  const audioParts = ieltsListening ? snapshot.questions.flatMap((item, i) =>
    item.listening && item.listening.id !== snapshot.questions[i - 1]?.listening?.id ? [{ clip: item.listening, index: i }] : []) : [];
  const instructions = question.questionType && questionInstructions[question.questionType];
  const pending = state.draft.pending.filter(item => item.mutation.questionId === question.id);
  const conflict = pending.find(item => item.conflict)?.conflict;
  const displayed = {
    ...state.saved, ...Object.fromEntries(state.draft.pending.map(item => [item.mutation.questionId, item.mutation.answer])),
  };
  const count = Object.values(displayed).filter(Boolean).length;
  const total = snapshot.questions.length;
  const locked = Boolean(state.draft.submitKey) || state.remaining === 0 || !state.storageReady;
  const time = state.remaining === null ? "Không giới hạn" :
    `${Math.floor(state.remaining / 60).toString().padStart(2, "0")}:${(state.remaining % 60).toString().padStart(2, "0")}`;
  const labelFor = (answer?: string) => question.options.find(option => option.id === answer)?.text || answer || "Bỏ trống";

  async function record(choice: string) {
    setWriting(true);
    try { await runner?.answer(question.id, choice); }
    finally { setWriting(false); }
  }

  return <div className={`exam-shell${ielts ? " ielts-exam" : ""}`}>
    <header className="exam-top">
      <div className="exam-brand"><Link href={snapshot.sourceAttemptId ? practiceAttemptHref(snapshot.sourceAttemptId, "mistakes") : catalog(snapshot.test)}
        aria-label={snapshot.sourceAttemptId ? "Về câu sai của bài gốc" : "Về thư viện và giữ bản nháp"} className="brand-mark">D</Link>
        <div className="exam-title"><strong>{snapshot.sourceAttemptId ? "Luyện lại câu sai · " : ""}{snapshot.test.title}</strong>
          <span>Target {targetLabel(snapshot.target, snapshot.targetCorrect, total)} · {snapshot.mode === "simulation" ? "Mô phỏng" : "Luyện tập"}</span></div>
      </div>
      <span role="status" className="save-state">{state.status}</span>
      <div className="exam-time"><Icon name="clock" /><span>{time}</span></div>
      <button type="button" className={`btn ${ielts ? "btn-red" : "btn-primary"}`} disabled={locked || writing || state.draft.pending.length > 0}
        onClick={() => setConfirm(true)}>Nộp bài</button>
    </header>
    <div className="exam-layout">
      <aside className="question-nav"><h3>Danh sách câu hỏi</h3><p>{count}/{total} câu đã trả lời</p>
        <div className="question-grid">{snapshot.questions.map((q, i) =>
          <button key={q.id} type="button" className={`qnum ${displayed[q.id] ? "done" : ""} ${index === i ? "active" : ""} ${flags.includes(i) ? "flagged" : ""}`}
            aria-label={`Câu ${q.order}`} aria-current={index === i} onClick={() => setIndex(i)}>{q.order}</button>)}</div>
      </aside>
      <main className="exam-content">
        {toeicParts.length > 1 && <nav className="reading-question-picker listening-part-picker" aria-label="Các Part TOEIC">
          {toeicParts.map(({ part, index }) => <button type="button" key={part}
            className={`btn btn-sm ${question.part === part ? "btn-primary" : ""}`} aria-current={question.part === part}
            onClick={() => setIndex(index)}>Part {part}</button>)}
        </nav>}
        {audioParts.length > 1 && snapshot.test.part === 0 && !snapshot.test.selection && <nav className="reading-question-picker listening-part-picker" aria-label="Các phần IELTS Listening">
          {audioParts.map(({ clip, index }, part) => <button type="button" key={clip.id}
            className={`btn btn-sm ${question.listening?.id === clip.id ? "btn-red" : ""}`}
            aria-current={question.listening?.id === clip.id} onClick={() => setIndex(index)}>Part {part + 1}</button>)}
        </nav>}
        {(ielts || toeicParts.length > 1) && <label className="reading-question-picker">Chuyển câu
          <select value={index} onChange={event => setIndex(Number(event.target.value))}>
            {snapshot.questions.map((item, i) => <option value={i} key={item.id}>Câu {item.order}{displayed[item.id] ? " · Đã trả lời" : ""}</option>)}
          </select>
        </label>}
        <div className={`exam-workspace mock-exam-workspace${question.passage || question.listening ? " has-passage" : ""}`}>
        {question.listening && <ListeningPlayer key={question.listening.id} attemptId={id} clip={question.listening} />}
        {question.passage && <section className="card passage-card" aria-label="Đoạn đọc">
          <div className="passage-body"><h2>{question.passage.title}</h2>
            <PassageDocuments passage={question.passage} />
          </div>
        </section>}
        <article className="card question-card">
          <div className="question-count">Câu {question.order} / {total}</div>
          <div className="section-title"><h2>{question.prompt}</h2>
            <button type="button" className="btn" aria-pressed={flags.includes(index)}
              onClick={() => setFlags(flags.includes(index) ? flags.filter(item => item !== index) : [...flags, index])}>{flags.includes(index) ? "Bỏ dấu" : "Đánh dấu"}</button>
          </div>
          {instructions && <p>{instructions}</p>}
          {completion ?
            <CompletionAnswer key={question.id} value={displayed[question.id] ?? ""} maxWords={question.maxWords ?? 1}
              listening={ieltsListening} disabled={locked || writing || Boolean(conflict)} save={record} /> :
          <div className="answers">{question.options.map(option =>
            <button type="button" key={option.id} disabled={locked || writing || Boolean(conflict)} aria-pressed={displayed[question.id] === option.id}
              className={`answer ${displayed[question.id] === option.id ? "selected" : ""}`}
              onClick={() => void record(option.id)}>
              {question.questionType !== "matching-headings" && question.questionType !== "true-false-not-given" && <span className="answer-key">{option.label}</span>}
              {option.text && <span>{option.text}</span>}
            </button>)}</div>}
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
      </div><PracticeSourceCredit source={snapshot.test.source} /></main>
    </div>
    {confirm && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="submit-title">
      <h2 id="submit-title">Nộp bài</h2>
      <p>{count === total ? "Bạn đã trả lời toàn bộ câu hỏi." : `Bạn còn ${total - count} câu chưa trả lời.`}</p>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={() => setConfirm(false)}>Quay lại</button>
        <button type="button" className={`btn ${ielts ? "btn-red" : "btn-primary"}`} disabled={locked || writing || state.draft.pending.length > 0}
          onClick={() => { setConfirm(false); void runner?.submit(); }}>Xác nhận nộp bài</button>
      </div>
    </section></div>}
  </div>;
}

function CompletionAnswer({ value, maxWords, listening, disabled, save }: {
  value: string; maxWords: number; listening: boolean; disabled: boolean; save: (answer: string) => Promise<void>;
}) {
  const [input, setInput] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const answer = input ?? value;
  const normalized = answer.trim().replace(/\s+/g, " ");

  async function commit() {
    if (disabled || input === null) return;
    if (normalized && normalized.split(" ").length > maxWords) { setError(true); return; }
    if (normalized !== value) await save(normalized);
    setInput(previous => previous === input ? null : previous);
  }

  return <form className="completion-answer field" onSubmit={event => { event.preventDefault(); void commit(); }}>
    <label htmlFor="reading-answer">Đáp án của bạn</label>
    <input id="reading-answer" type="text" value={answer} maxLength={120} autoComplete="off" spellCheck={false}
      aria-describedby="reading-word-limit" aria-invalid={error} disabled={disabled}
      onChange={event => { setInput(event.target.value); setError(false); }}
      onBlur={event => { if (!event.currentTarget.form?.contains(event.relatedTarget)) void commit(); }} />
    <p id="reading-word-limit">Dùng tối đa {maxWords} {listening ? "từ hoặc số từ đoạn nghe." : "từ trong đoạn đọc."}</p>
    {error && <p role="alert">Đáp án vượt quá giới hạn số từ.</p>}
    <button type="submit" className="btn btn-red" disabled={disabled || input === null}>Lưu đáp án</button>
  </form>;
}

function PassageDocuments({ passage }: { passage: ReadingPassage }) {
  return <div className="reading-documents" lang="en">{passage.documents.map((document, index) =>
    <div className="reading-document" key={index}>{document}</div>)}</div>;
}

export function PracticeReview({ id, screen, showAll }: { id: string; screen: "results" | "mistakes"; showAll?: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<AttemptResult | AttemptReview>();
  const [message, setMessage] = useState("Đang tải…");
  const [retry, setRetry] = useState(0);
  const [mistakeResult, setMistakeResult] = useState<AttemptResult>();
  const reviewHref = practiceAttemptHref(id, "mistakes");
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) };
    const request = screen === "results" ? getAttemptResult(id, options) : getAttemptReview(id, options);
    if (screen === "mistakes") {
      void getAttemptResult(id, options).then(response => {
        if (!controller.signal.aborted && response.status === 200) setMistakeResult(response.data);
      }).catch(() => {});
    }
    void request.then(response => {
      if (controller.signal.aborted) return;
      if (response.status === 200) setData(response.data);
      else if (response.status === 401) router.replace(`/login?returnTo=${encodeURIComponent(practiceAttemptHref(id, screen) + (showAll ? "&review=all" : ""))}`);
      else if (Number(response.status) === 409) setMessage("Bài chưa được nộp.");
      else if (Number(response.status) === 404) setMessage("Không tìm thấy bài làm.");
      else setMessage("Chưa tải được dữ liệu. Hãy thử lại.");
    }).catch(() => { if (!controller.signal.aborted) setMessage("Chưa tải được dữ liệu. Hãy thử lại."); });
    return () => controller.abort();
  }, [id, screen, retry, router, showAll]);

  const isReview = data && "questions" in data;
  useEffect(() => {
    if (!isReview || !showAll || !window.location.hash.startsWith("#question-")) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [isReview, showAll]);
  const result = isReview || !data ? mistakeResult : data;
  const test = result?.test;
  const ielts = test?.exam === "ielts";
  const ieltsListening = test?.skill === "listening";
  const examLabel = ielts ? (ieltsListening ? "IELTS Listening" : "IELTS Reading") : test?.part ? `TOEIC Part ${test.part}` : "TOEIC";
  return <main className={`study-page page ${screen === "results" ? "results-page" : "mistakes-page"} ${ielts ? "ielts-theme" : "toeic-results"}`}><div className="page-inner">
    <header className="page-head">
      <div><p className="eyebrow">{result?.sourceAttemptId ? "Luyện lại câu sai" : test ? examLabel : "Luyện đề"}</p>
        <h1>{screen === "results" ? "Kết quả bài làm" : showAll ? "Đáp án và giải thích" : "Xem lại câu sai"}</h1></div>
      <div className="question-actions"><Link className="btn" href={catalog(test)}>Về thư viện</Link>
        {result?.sourceAttemptId && <Link className="btn" href={practiceAttemptHref(result.sourceAttemptId, "results")}>Kết quả bài gốc</Link>}
        {screen === "results" ? <>
          <Link className="btn" href={reviewHref}>Xem câu sai</Link>
          <Link className={`btn ${ielts ? "btn-red" : "btn-primary"}`} href={`${reviewHref}&review=all`}>Xem đáp án</Link>
        </> : <Link className="btn" href={practiceAttemptHref(id, "results")}>Xem kết quả</Link>}
        {test && data && <RetryMistakes id={id} test={test}
          count={isReview ? data.mistakeCount : data.totalCount - data.correctCount}
          activeId={isReview ? data.activeRetryId : undefined} />}
      </div>
    </header>
    {!data ? <section className="card card-pad"><p role="status">{message}</p>
      <button type="button" className="btn" onClick={() => setRetry(retry + 1)}>Tải lại</button>{" "}
      <Link className="btn" href={practiceAttemptHref(id, test ? practiceScreen(test) : "reading")}>Mở bài làm</Link>
    </section> : isReview ? <>
      <nav aria-label="Phạm vi xem đáp án" className="page-actions">
        <Link className="btn" aria-current={showAll ? "page" : undefined} href={`${reviewHref}&review=all`}>Tất cả câu · {data.questions.length}</Link>
        <Link className="btn" aria-current={showAll ? undefined : "page"} href={reviewHref}>Câu sai và bỏ trống · {data.mistakeCount}</Link>
      </nav>
      <PracticeSourceCredit source={test?.source} />
      <AttemptVocabularyPanel attemptId={id} exam={test?.exam} />
      {!showAll && data.mistakeCount === 0 && <div className="card card-pad">Bạn đã trả lời đúng tất cả các câu.</div>}
      {data.questions.filter(item => showAll || !item.isCorrect).map(item => <article className="card card-pad" key={item.questionId} id={`question-${item.questionId}`}>
        <p className="eyebrow">Câu {item.order} · {item.isCorrect ? "Đúng" : item.selectedAnswer ? "Sai" : "Bỏ trống"}</p><h2>{item.prompt}</h2>
        <p>Bạn chọn <strong>{ielts ? item.selectedText || "Bỏ trống" : item.selectedAnswer ? `${item.selectedAnswer}. ${item.selectedText}` : "Bỏ trống"}</strong></p>
        <p>Đáp án đúng <strong>{item.options.length ? `${item.correctAnswer}. ${item.correctText}` : item.correctText}</strong></p>
        {showAll && item.options.length > 0 && <ul aria-label="Các lựa chọn">{item.options.map(option =>
          <li key={option.id}>{option.label}. {option.text}</li>)}</ul>}
        <p><strong>Giải thích</strong> · {item.explanation}</p>
        {item.passage && <details><summary>{item.passage.title}</summary>
          <PassageDocuments passage={item.passage} />
        </details>}
        {item.vocabularyLemma && <SaveMistakeWord id={id} questionId={item.questionId} lemma={item.vocabularyLemma} alreadySaved={item.vocabularySaved} />}
      </article>)}
    </> : <section className="card result-hero">
      <div className="score-ring" style={{ "--score-progress": `${data.correctCount / data.totalCount * 100}%`,
        background: `conic-gradient(var(${ielts ? "--ielts" : "--toeic"}) ${data.correctCount / data.totalCount * 100}%, #e3ebf5 0)` } as CSSProperties}>
        <div className="score-value"><strong>{data.correctCount}/{data.totalCount}</strong><span>câu đúng</span></div>
      </div>
      <div className="result-copy"><h2>{data.test.title}</h2><p>{data.targetMet ? "Bạn đã đạt mục tiêu." : "Bạn chưa đạt mục tiêu."}</p>
        {ielts && !data.sourceAttemptId && !data.test.selection && data.totalCount === 40 && <p><strong>{ieltsListening
          ? `Band Listening ước tính ${data.listeningBand?.toFixed(1) ?? "< 4.0"}`
          : `Band Reading ước tính ${data.readingBand?.toFixed(1) ?? (data.test.track === "general" ? "< 3.0" : "< 2.5")}`}</strong></p>}
        {data.toeicTotalScore !== undefined && <p><strong>Tổng điểm TOEIC ước tính {data.toeicTotalScore}/990</strong></p>}
        {data.listening?.score != null && <p><strong>Listening ước tính {data.listening.score}/495</strong> · {data.listening.correctCount}/{data.listening.totalCount} câu đúng</p>}
        {data.reading?.score != null && <p><strong>Reading ước tính {data.reading.score}/495</strong> · {data.reading.correctCount}/{data.reading.totalCount} câu đúng</p>}
        {data.scoring && <p><a href={data.scoring.sourceUrl} target="_blank" rel="noreferrer">Bảng quy đổi tham khảo</a></p>}
        <PracticeSourceCredit source={data.test.source} />
        <div className="target-row"><span className="target-chip">Target {targetLabel(data.target, data.targetCorrect, data.totalCount)}</span>
          <span className="target-chip">+{data.awardedXp} XP</span></div>
        <XpBreakdown rewards={data.rewards} />
        {data.xpEligibility === "insufficient-answers" && <p>Bài làm chưa đủ số câu trả lời để nhận XP.</p>}
        {data.xpEligibility === "too-fast" && <p>Thời gian làm bài dưới ngưỡng nhận XP.</p>}
      </div>
    </section>}
    {data && test && (practiceScreen(test) === "listening" || test.selection?.scope === "full") &&
      <ListeningReview attemptId={id} />}
  </div></main>;
}

function RetryMistakes({ id, test, count, activeId }: { id: string; test: PracticeTestSummary; count: number; activeId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const primary = `btn ${test.exam === "ielts" ? "btn-red" : "btn-primary"}`;
  if (activeId) return <Link className={primary} href={practiceAttemptHref(activeId, practiceScreen(test))}>Tiếp tục luyện lại</Link>;
  if (!count) return null;

  async function start(form: FormData) {
    setBusy(true);
    setMessage("");
    try {
      const minutes = form.get("time");
      const response = await retryAttemptMistakes(id, {
        targetCorrect: Number(form.get("target")), timeLimitMinutes: minutes ? Number(minutes) : null,
      }, { signal: AbortSignal.timeout(10000) });
      if (response.status === 201) {
        router.push(practiceAttemptHref(response.data.id, practiceScreen(response.data.test)));
        return;
      }
      if (response.status === 401) {
        router.replace(`/login?returnTo=${encodeURIComponent(practiceAttemptHref(id, "mistakes"))}`);
        return;
      }
      setMessage(response.data.message || "Chưa mở được lượt luyện lại.");
    } catch {
      setMessage("Chưa mở được lượt luyện lại. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button className={primary} type="button" onClick={() => { setMessage(""); setOpen(true); }}>Luyện lại câu sai</button>
    {open && <div className="modal-backdrop">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="retry-title">
        <h2 id="retry-title">Luyện lại câu sai</h2>
        <p>{count} câu sai hoặc bỏ trống từ bài gốc. Lượt luyện được lưu riêng.</p>
        <form action={start}>
          <label className="field">Target số câu đúng<input type="number" name="target" min={1} max={count} required defaultValue={Math.ceil(count * .8)} /></label>
          <label className="field">Thời gian<select name="time" defaultValue="">
            <option value="">Không giới hạn</option>
            {[5, 10, 15, 30, 60].map(value => <option key={value} value={value}>{value} phút</option>)}
          </select></label>
          {message && <p role="alert">{message}</p>}
          <div className="modal-actions"><button type="button" className="btn" disabled={busy} onClick={() => setOpen(false)}>Quay lại</button>
            <button type="submit" className={primary} disabled={busy}>Bắt đầu luyện lại</button></div>
        </form>
      </section>
    </div>}
  </>;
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
        router.replace(`/login?returnTo=${encodeURIComponent(practiceAttemptHref(id, "mistakes"))}`);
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
