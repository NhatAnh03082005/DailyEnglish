"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { listVocabularyWords } from "@/shared/api/generated/dailyEnglish";
import type { ExamType, MemoryStatus, SavedWord, SavedWordSourceKind } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";
import { StudyPage, StudyStatus } from "./StudyPage";
import { memory, pronounce, reviewDate, sourceLabels, studyHref, vocabularyRoot, type WordFilters } from "./study-options";
import { useStudyRequest } from "./use-study-request";

type Viewer = Parameters<typeof StudyPage>[0]["viewer"];
const toeicWords = (init: RequestInit) => listVocabularyWords({ exam: "toeic" }, init);
const ieltsWords = (init: RequestInit) => listVocabularyWords({ exam: "ielts" }, init);
const exams = ["toeic", "ielts"] as const;

export function ApiVocabularyHub({ viewer }: { viewer: Viewer }) {
  const toeic = useStudyRequest<SavedWord[]>(toeicWords, 200);
  const ielts = useStudyRequest<SavedWord[]>(ieltsWords, 200);
  const due = toeic.data && ielts.data ? [...toeic.data, ...ielts.data].filter(word => word.isDue).length : undefined;

  return <StudyPage viewer={viewer} active="vocabulary" pageClass="vocab-hub-page vocab-hub-showcase">
    <header className="page-head vocab-hub-head"><div><p className="eyebrow">Học từ vựng</p><h1>Chọn bộ từ muốn học</h1>
      <p>Ôn từ đến hạn và ghi nhớ từ trong ngữ cảnh.</p></div>
      <Link className="btn btn-violet" href={studyHref("flashcards", undefined, { due: true })}>
        {due === undefined ? "Ôn từ đến hạn" : `Ôn ${due} từ đến hạn`}
      </Link>
    </header>
    <div className="action-panel vocab-set-panel vocab-set-panel-expanded">
      {exams.map(exam => {
        const words = (exam === "toeic" ? toeic : ielts).data;
        const label = exam.toUpperCase();
        return <article key={exam} className={`action-card vocab-set-card ${exam}-set`}><span className="action-icon"><Icon name="book" /></span>
          <h2>Từ vựng {label}</h2><p>{words ? `${words.length} từ đã lưu · ${words.filter(word => word.isDue).length} từ đến hạn` : `Từ vựng cá nhân từ bài luyện ${label}.`}</p>
          <div className="action-options">
            <Link className="choice-pill" href={`${vocabularyRoot}/${exam}`}>Mở thư viện</Link>
            <Link className="choice-pill" href={studyHref("quiz", exam)}>Kiểm tra nhanh</Link>
            <Link className="choice-pill" href={studyHref("flashcards", exam)}>Flashcard</Link>
          </div>
        </article>;
      })}
    </div>
  </StudyPage>;
}

export function ApiVocabularyLibrary({ viewer, exam = "toeic" }: { viewer: Viewer; exam?: ExamType }) {
  const allWords = useStudyRequest<SavedWord[]>(exam === "ielts" ? ieltsWords : toeicWords, 200);
  const [tab, setTab] = useState<"all" | "due" | "mistakes" | "reviewMistakes">("all");
  const [origin, setOrigin] = useState<Exclude<SavedWordSourceKind, "mistakes">>();
  const [memoryStatus, setMemoryStatus] = useState<MemoryStatus>();
  const source = tab === "mistakes" ? "mistakes" : origin;
  const filters: WordFilters = { source, memoryStatus, due: tab === "due" || undefined, reviewMistakes: tab === "reviewMistakes" || undefined };
  const filtered = useCallback((init: RequestInit) => listVocabularyWords({ exam, source, memoryStatus,
    due: tab === "due" || undefined, reviewMistakes: tab === "reviewMistakes" || undefined }, init), [exam, source, memoryStatus, tab]);
  const isFiltered = tab !== "all" || Boolean(source || memoryStatus);
  const filteredWords = useStudyRequest<SavedWord[]>(filtered, 200, isFiltered);
  const list = isFiltered ? filteredWords : allWords;
  const all = allWords.data ?? [];
  const label = exam.toUpperCase();
  const primary = exam === "ielts" ? "btn-red" : "btn-primary";
  const due = all.filter(word => word.isDue).length;
  const remembered = all.filter(word => word.memoryStatus === "remembered" || word.memoryStatus === "mastered").length;
  const rememberedPercent = all.length ? Math.round(remembered / all.length * 100) : 0;
  const mastered = all.filter(word => word.memoryStatus === "mastered").length;

  return <StudyPage viewer={viewer} active="vocabulary"><div className={`vocab-page ${exam}-library`}>
    <header className="page-head"><div><p className="eyebrow">Thư viện cá nhân</p><h1>Từ vựng {label}</h1>
      {allWords.data && <p>{all.length} từ đã lưu · {due} từ đến hạn</p>}</div>
      <div className="page-actions"><Link className={`btn ${primary}`} href={studyHref("flashcards", exam, filters)}>Flashcard</Link>
        <Link className="btn" href={studyHref("quiz", exam, filters)}>Kiểm tra nhanh</Link>
        <Link className="btn" href={`${vocabularyRoot}/sets?exam=${exam}`}>Bộ từ đã xuất bản</Link></div>
    </header>
    {allWords.data && <section className="vocab-summary">
      <div className="card vocab-main-stat"><div className="vocab-ring" data-progress={`${rememberedPercent}%`} aria-hidden="true"
        style={{ background: `conic-gradient(var(--${exam}) ${rememberedPercent}%, #e3ebf5 0)` }} />
        <div className="vocab-goal-copy"><span className={`tag ${exam}`}>Tiến độ ôn</span><h2>{remembered} / {all.length} từ đã nhớ</h2></div></div>
      <div className="card compact-stat"><strong>{due}</strong><span>Đến hạn</span></div>
      <div className="card compact-stat"><strong>{mastered}</strong><span>Thành thạo</span></div>
    </section>}
    <div className="card toolbar vocab-toolbar">
      <div className="tabs">{([['all', 'Tất cả'], ['due', 'Đến hạn'], ['mistakes', 'Từ câu sai'], ['reviewMistakes', 'Từ từng kiểm tra sai']] as const).map(([value, title]) =>
        <button key={value} type="button" aria-pressed={tab === value} className={`tab ${tab === value ? "active" : ""}`} onClick={() => setTab(value)}>{title}</button>)}</div>
      <div className="filters">
        <div className="select-wrap"><select aria-label="Nguồn từ" value={origin ?? ""} disabled={tab === "mistakes"}
          onChange={event => setOrigin(event.target.value as typeof origin || undefined)}>
          <option value="">Mọi nguồn</option><option value="question">Câu hỏi</option><option value="passage">Đoạn đọc</option><option value="transcript">Transcript</option>
        </select></div>
        <div className="select-wrap"><select aria-label="Trạng thái ghi nhớ" value={memoryStatus ?? ""}
          onChange={event => setMemoryStatus(event.target.value as MemoryStatus || undefined)}>
          <option value="">Mọi trạng thái</option>
          {Object.entries(memory).map(([value, [title]]) => <option key={value} value={value}>{title}</option>)}
        </select></div>
      </div>
    </div>
    {!list.data ? <StudyStatus error={list.error} retry={list.retry} /> :
      <div className="mock-table-scroll" tabIndex={0} role="region" aria-label={`Bảng từ vựng ${label}`}>
        <section className="card vocab-list-card">
          <div className="vocab-list-head"><span>Từ vựng</span><span>Nghĩa</span><span>Nguồn</span><span>Bộ từ</span><span>Trạng thái</span></div>
          {list.data.map(word => <div className="vocab-row" key={word.id}>
            <div className="word-cell"><button className="sound-btn" aria-label={`Nghe phát âm ${word.lemma}`} type="button" onClick={() => pronounce(word)}><Icon name="volume" /></button>
              <div><strong>{word.lemma}</strong><small>{word.phonetic}</small></div></div>
            <div className="meaning-cell">{word.meaning}<div><small>{word.context}</small></div></div>
            <div className="source-cell">{word.sourceSetId ?
              <Link href={`/app/vocabulary/sets/${word.sourceSetId}`}>{word.sourceTitle}</Link> :
              word.sourceAttemptId && word.sourceQuestionId ?
                <Link href={`/app/attempts/${word.sourceAttemptId}/mistakes?source=api&review=all#question-${word.sourceQuestionId}`}>{word.sourceTitle}</Link> :
                word.sourceTitle}
              <div><small>{sourceLabels[word.sourceKind ?? "mistakes"]}</small></div></div>
            <span className={`tag ${exam}`}>{label}</span>
            <div className="vocabulary-memory"><span className={`tag ${memory[word.memoryStatus][1]}`}>{memory[word.memoryStatus][0]}</span>
              <small>{word.correctCount} đúng · {word.incorrectCount} sai</small>
              <small>{word.isDue ? "Đến hạn ôn" : `Ôn lại ${reviewDate(word.dueAt)}`}</small></div>
          </div>)}
          {!list.data.length && <p className="card-pad">{isFiltered ? "Chưa có từ trong bộ lọc này." : "Chưa có từ đã lưu."}{" "}
            <Link href={exam === "toeic" ? "/app/practice?exam=toeic&part=5" : "/app/practice?exam=ielts"}>Luyện đề {label}</Link>
          </p>}
        </section>
      </div>}
  </div></StudyPage>;
}
