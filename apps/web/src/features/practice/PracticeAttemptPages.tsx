"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { getAttemptResult, getAttemptReview, retryAttemptMistakes, saveVocabularyWord } from "@/shared/api/generated/dailyEnglish";
import type { AttemptResult, AttemptReview, Mistake, PracticeTestSummary, ScoreTarget } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";
import { XpBreakdown } from "@/shared/ui/XpBreakdown";

import { practiceAttemptHref, practiceScreen, practiceTestTitle, type AttemptScreen } from "./attempt-links";
import { attemptStatusLabel, usePracticeAttempt } from "./use-practice-attempt";
import { formatToeicAnswer } from "./toeic-answers";
import { PracticeSourceCredit } from "./PracticeSourceCredit";
import { ListeningPlayer, ListeningQuestionImage, ListeningReview } from "./ListeningMedia";
import { PassageDocuments } from "./PassageDocuments";
import { ToeicPartWorkspace } from "./ToeicPartWorkspace";
import { IeltsAttemptWorkspace } from "./IeltsAttemptWorkspace";
import { getSourceBlocks, GroupDirections } from "./IeltsSourceGroups";
import { answeredQuestions } from "./ielts-choice-answers";
import { completionPrompt, PracticeQuestionPrompt } from "./PracticeQuestionPrompt";
import ieltsStyles from "./IeltsAttemptWorkspace.module.css";
import toeicStyles from "./ToeicPartWorkspace.module.css";
import { AttemptVocabularyPanel } from "./AttemptVocabularyPanel";
import { StudyPage } from "@/features/vocabulary/StudyPage";
import type { StudyViewer } from "@/features/vocabulary/StudyAccount";

function targetLabel(target: ScoreTarget | undefined, correct: number | null, total: number, english = false) {
  if (target?.kind === "ielts-band") return `Band ${target.value.toFixed(1)}`;
  if (target) return `${target.value} ${english ? "points" : "điểm"}`;
  return `${correct}/${total} ${english ? "correct" : "câu đúng"}`;
}

function ieltsTitle(title: string) {
  const name = title.replace("Bài luyện 40 câu", "40-question practice test");
  if (/^\d+\.\s/.test(name)) return name;
  const number = /\bTest\s+(\d+)\b/i.exec(name)?.[1];
  return number ? `${number}. ${name}` : name;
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

export function PracticeAttempt({ id, accountId, screen }: { id: string; accountId: string; screen: AttemptScreen }) {
  const { state, runner } = usePracticeAttempt(id, accountId, screen);
  const [confirm, setConfirm] = useState<"listening" | "submit">();
  const [completingListening, setCompletingListening] = useState(false);
  const [phaseError, setPhaseError] = useState("");
  const [writing, setWriting] = useState(false);
  const [showToeicQuestions, setShowToeicQuestions] = useState(true);
  const writes = useRef(Promise.resolve());
  const snapshot = state.snapshot;
  if (!snapshot) return <main className="study-page" lang="en"><div className="card card-pad">
    <p role="status">{attemptStatusLabel(state.status, true)}</p><button className="btn" type="button" onClick={() => void runner?.retry()}>Retry</button>
    {" "}<Link href={catalog()}>Back to practice</Link>
  </div></main>;

  const ielts = snapshot.test.exam === "ielts";
  const displayed = {
    ...state.saved, ...Object.fromEntries(state.draft.pending.map(item => [item.mutation.questionId, item.mutation.answer])),
  };
  const count = answeredQuestions(snapshot.questions, displayed).size;
  const total = snapshot.questions.length;
  const inListeningPhase = snapshot.toeicPhase === "listening";
  const timeExpired = state.remaining === 0;
  const listeningExpired = inListeningPhase && timeExpired;
  const locked = Boolean(state.draft.submitKey) || !state.storageReady;
  const answersDisabled = locked || timeExpired || writing;
  const actionDisabled = locked || (timeExpired && !inListeningPhase) || writing || completingListening || state.draft.pending.length > 0;
  const unansweredListening = inListeningPhase ? snapshot.questions.filter(item => item.part && item.part <= 4 && !displayed[item.id]).length : 0;
  const time = state.remaining === null ? "Untimed" :
    `${Math.floor(state.remaining / 60).toString().padStart(2, "0")}:${(state.remaining % 60).toString().padStart(2, "0")}`;
  const timer = <div className="exam-time" aria-label="Time remaining"><Icon name="clock" /><span>{time}</span></div>;
  async function record(choice: string, questionId: string) {
    if (!runner) return;
    setWriting(true);
    const write = writes.current.then(() => runner.answer(questionId, choice));
    writes.current = write;
    try { await write; }
    finally { if (writes.current === write) setWriting(false); }
  }

  function confirmListening() {
    setPhaseError("");
    setConfirm("listening");
  }

  async function finishListening() {
    setCompletingListening(true);
    setPhaseError("");
    try {
      if (await runner?.completeListening()) setConfirm(undefined);
      else setPhaseError("Could not start Reading. Check that your answers are saved and try again.");
    } finally { setCompletingListening(false); }
  }

  const submit = <button type="button" className={`btn ${ielts ? "btn-red" : "btn-primary"}${inListeningPhase ? " complete-listening" : ""}`}
    disabled={ielts ? locked || timeExpired : actionDisabled} onClick={() => inListeningPhase ? confirmListening() : setConfirm("submit")}>
    {inListeningPhase ? "Finish Listening" : "Submit"}
  </button>;
  const display = practiceTestTitle(snapshot.test.title, snapshot.test.exam);
  const testTitle = (snapshot.sourceAttemptId ? "Retry · " : "") +
    (ielts ? ieltsTitle(display.title) : display.title.replace("Đề mẫu DailyEnglish", "DailyEnglish sample test"));
  const fullListeningAudio = !ielts && inListeningPhase && !listeningExpired && snapshot.fullListeningClipId
    ? <ListeningPlayer key={snapshot.fullListeningClipId} attemptId={snapshot.id} compact showImage={false} english
        clip={{ id: snapshot.fullListeningClipId, hasImage: false }} />
    : undefined;
  const toggleToeicQuestions = <button type="button" className={toeicStyles.navigationToggle}
    aria-expanded={showToeicQuestions} aria-controls="toeic-question-list"
    aria-label={showToeicQuestions ? "Hide question list" : "Show question list"}
    title={showToeicQuestions ? "Hide question list" : "Show question list"}
    onClick={() => setShowToeicQuestions(visible => !visible)}>
    <Icon name="grid" width={18} height={18} /><span>Questions</span>
  </button>;

  const renderHeader = (audio?: ReactNode, sectionLabel?: string, readingControls?: ReactNode) =>
    <header className="exam-top" data-audio={audio ? true : undefined}>
      <div className="exam-brand"><Link href={snapshot.sourceAttemptId ? practiceAttemptHref(snapshot.sourceAttemptId, "mistakes") : catalog(snapshot.test)}
        aria-label={snapshot.sourceAttemptId ? "Back to original answers" : "Back to practice and keep draft"} className="brand-mark">D</Link>
        <div className="exam-title"><strong title={testTitle}>{testTitle}</strong>
          {display.oldFormat && <span>(Old format)</span>}
          <span>{sectionLabel && sectionLabel + " · "}Target {targetLabel(snapshot.target, snapshot.targetCorrect, total, true)} · {snapshot.mode === "simulation" ? "Simulation" : "Practice"}</span></div>
      </div>
      {audio && <div className={ielts ? ieltsStyles.headerMedia : toeicStyles.headerMedia}>{audio}</div>}
      <div className="exam-controls">
        <span role="status" className="save-state">{attemptStatusLabel(state.status, true)}</span>
        {readingControls}
        {ielts ? <div className={ieltsStyles.submission}>{timer}{submit}</div> : <>{timer}{submit}</>}
      </div>
    </header>;

  return <div lang="en" className={`exam-shell api-exam-shell ${ielts ? "ielts-exam " + ieltsStyles.shell : toeicStyles.shell}`}>
    {!ielts && renderHeader(fullListeningAudio, undefined, toggleToeicQuestions)}
    {!ielts ? <ToeicPartWorkspace key={snapshot.id} snapshot={snapshot} displayed={displayed} pending={state.draft.pending}
      disabled={answersDisabled || completingListening} listeningExpired={listeningExpired}
      canCompleteListening={!actionDisabled} showNavigation={showToeicQuestions} answer={(questionId, choice) => record(choice, questionId)}
      resolve={(questionId, keepLocal) => void runner?.resolve(questionId, keepLocal)} retry={() => void runner?.retry()}
      onCompleteListening={confirmListening} /> : <IeltsAttemptWorkspace key={snapshot.id} snapshot={snapshot} renderHeader={renderHeader}
      displayed={displayed} pending={state.draft.pending} disabled={locked || timeExpired} answer={record}
      requestSubmit={locked || timeExpired ? undefined : () => setConfirm("submit")}
      resolve={(questionId, keepLocal) => runner?.resolve(questionId, keepLocal) ?? Promise.resolve()} retry={() => void runner?.retry()} />}
    {confirm === "listening" && inListeningPhase && <div className="modal-backdrop">
      <section className="modal listening-confirm" role="dialog" aria-modal="true" aria-labelledby="listening-confirm-title" aria-describedby="listening-confirm-description">
        <h2 id="listening-confirm-title">Finish Listening?</h2>
        <p id="listening-confirm-description">
          {unansweredListening ? `${unansweredListening} Listening questions are unanswered. ` : "You answered all Listening questions. "}
          Confirming stops the audio, locks Listening, and starts Part 5 with 70 minutes for Reading.
        </p>
        {phaseError && <p role="alert">{phaseError}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" disabled={completingListening} onClick={() => setConfirm(undefined)}>Back to Listening</button>
          <button type="button" className="btn btn-primary" disabled={actionDisabled} onClick={() => void finishListening()}>
            {completingListening ? "Starting Reading…" : "Start Reading"}
          </button>
        </div>
      </section>
    </div>}
    {confirm === "submit" && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="submit-title">
      <h2 id="submit-title">Submit test</h2>
      <p>{count} of {total} questions answered.</p>
      {(writing || state.draft.pending.length > 0) && <p role="status">Waiting for answers to save.</p>}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={() => setConfirm(undefined)}>Back to test</button>
        <button type="button" className={`btn ${ielts ? "btn-red" : "btn-primary"}`} disabled={actionDisabled}
          onClick={() => { setConfirm(undefined); void runner?.submit(); }}>Confirm submission</button>
      </div>
    </section></div>}
  </div>;
}

export function PracticeReview({ id, screen, showAll, viewer }: {
  id: string; screen: "results" | "mistakes"; showAll?: boolean; viewer: StudyViewer;
}) {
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
  const ielts = test?.exam === "ielts" || Boolean(isReview && data.questions.some(item => item.sourceDirections));
  const ieltsListening = test?.skill === "listening";
  const examLabel = ielts ? (ieltsListening ? "IELTS Listening" : "IELTS Reading") : test?.part ? `TOEIC Part ${test.part}` : "TOEIC";
  return <StudyPage viewer={viewer} active="practice" pageClass={`${screen === "results" ? "results-page" : "mistakes-page"} ${ielts ? "ielts-theme" : "toeic-results"}`}>
    <header className="page-head">
      <div><p className="eyebrow">{result?.sourceAttemptId ? "Luyện lại câu sai" : test ? examLabel : "Luyện đề"}</p>
        <h1>{screen === "results" ? "Kết quả bài làm" : showAll ? "Đáp án và giải thích" : "Xem lại câu sai"}</h1></div>
      <div className="page-actions"><Link className="btn" href={catalog(test)}>Về thư viện</Link>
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
      <ReviewQuestions id={id} items={data.questions} showAll={Boolean(showAll)} ielts={ielts} ieltsListening={ieltsListening} />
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
    {data && test && (practiceScreen(test) === "listening" || test.exam === "toeic" && test.selection?.scope === "full") &&
      <ListeningReview attemptId={id} />}
  </StudyPage>;
}

function ReviewQuestions({ id, items, showAll, ielts, ieltsListening }: {
  id: string; items: Mistake[]; showAll: boolean; ielts: boolean; ieltsListening: boolean;
}) {
  const visible = items.filter(item => showAll || !item.isCorrect);
  return getSourceBlocks(visible).map(block => {
    const renderedContexts = new Set<string>();
    return <Fragment key={block.questions[0].questionId}>
      {block.directions && <div className={ieltsStyles.reviewDirections}>
        <GroupDirections questions={block.questions} text={block.directions} />
      </div>}
      {block.questions.map(item => {
        const context = block.directions ? completionPrompt(item.prompt)?.context : undefined;
        const showContext = !context || !renderedContexts.has(context);
        if (context) renderedContexts.add(context);
        const selectedAnswer = !ielts && item.selectedAnswer
          ? formatToeicAnswer(item.selectedAnswer, item.selectedText)
          : item.selectedText || "Bỏ trống";
        const correctAnswer = item.options.length
          ? ielts ? `${item.correctAnswer}. ${item.correctText}` : formatToeicAnswer(item.correctAnswer, item.correctText)
          : item.correctText;
        return <article className="card card-pad" key={item.questionId} id={`question-${item.questionId}`}>
          <p className="eyebrow">Câu {item.order} · {item.isCorrect ? "Đúng" : item.selectedAnswer ? "Sai" : "Bỏ trống"}</p>
          <PracticeQuestionPrompt prompt={item.prompt} sourceDirections={block.directions} showContext={showContext} />
          <p>Bạn chọn <strong>{selectedAnswer}</strong></p>
          <p>Đáp án đúng <strong>{correctAnswer}</strong></p>
          {showAll && item.options.length > 0 && <ul aria-label="Các lựa chọn">{item.options.map(option =>
            <li key={option.id}>{ielts ? `${option.label}. ${option.text}` : formatToeicAnswer(option.label, option.text)}</li>)}</ul>}
          <p><strong>Giải thích</strong> · {item.explanation}</p>
          {item.imageId && <div className="listening-media">
            <ListeningQuestionImage attemptId={id} clipId={item.imageId}
              alt={ielts && !ieltsListening ? "Sơ đồ của bài đọc" : "Ảnh của câu hỏi Listening"} />
          </div>}
          {item.passage && <details><summary>{item.passage.title}</summary>
            <PassageDocuments passage={item.passage} />
          </details>}
          {item.vocabularyLemma && <SaveMistakeWord id={id} questionId={item.questionId} lemma={item.vocabularyLemma} alreadySaved={item.vocabularySaved} />}
        </article>;
      })}
    </Fragment>;
  });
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
