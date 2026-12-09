"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { listVocabularyWords } from "@/shared/api/generated/dailyEnglish";
import type { ExamType, SavedWord } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";
import { StudyStatus } from "./StudyPage";
import { pronounce, sourceLabels, studyHref, vocabularyRoot, type WordFilters } from "./study-options";
import { useStudyRequest } from "./use-study-request";

export function ApiFlashcards({ exam, filters }: { exam?: ExamType; filters: WordFilters }) {
  const { due, source, memoryStatus, reviewMistakes } = filters;
  const get = useCallback((options: RequestInit) => listVocabularyWords({ exam, due, source, memoryStatus, reviewMistakes }, options),
    [exam, due, source, memoryStatus, reviewMistakes]);
  const words = useStudyRequest<SavedWord[]>(get, 200);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const word = words.data?.[index];
  const activeExam = word?.exam ?? exam;
  const primary = activeExam === "ielts" ? "btn-red" : "btn-primary";

  function step(next: number) { setIndex(next); setFlipped(false); }
  function flip() { setFlipped(value => !value); }

  return <main className={`study-page ${activeExam === "ielts" ? "ielts-exam" : ""}`}>
    <div className="page-actions vocabulary-study-nav"><Link className="btn" href={exam ? `${vocabularyRoot}/${exam}` : vocabularyRoot}>Về thư viện</Link></div>
    {!words.data ? <StudyStatus error={words.error} retry={words.retry} /> : !word ? <p className="card card-pad">Chưa có từ để ôn theo bộ lọc này.</p> :
      <div className="flash-stage">
        <div className="flash-meta">{due ? "Ôn từ đến hạn" : "Flashcard"} {word.exam.toUpperCase()} · {index + 1}/{words.data.length}</div>
        <article className={`flashcard ${flipped ? "flipped" : ""}`} onClick={flip}>
          <div className="flashcard-inner">
            <div className="flash-face flash-front" aria-hidden={flipped}>
              <span className="word-type">{[word.partOfSpeech, sourceLabels[word.sourceKind ?? "mistakes"]].filter(Boolean).join(" · ")}</span>
              <h1 lang="en">{word.lemma}</h1><div className="phonetic">{word.phonetic}</div>
              <button type="button" className="flash-audio" tabIndex={flipped ? -1 : 0} aria-label={`Nghe phát âm ${word.lemma}`}
                onClick={event => { event.stopPropagation(); pronounce(word); }}><Icon name="volume" /></button>
            </div>
            <div className="flash-face flash-back" aria-hidden={!flipped}>
              <h2>{word.meaning}</h2>
              {word.definition && <p className="definition" lang="en">{word.definition}</p>}
              <p className="context-quote" lang="en">{word.context}</p>
            </div>
          </div>
        </article>
        <div className="page-actions mock-study-actions">
          <button type="button" className="btn" disabled={index === 0} onClick={() => step(index - 1)}>Từ trước</button>
          <button type="button" className="btn" aria-pressed={flipped} onClick={flip}>Lật thẻ</button>
          <button type="button" className={`btn ${primary}`} disabled={index + 1 === words.data.length} onClick={() => step(index + 1)}>Từ tiếp theo</button>
          <Link className="btn" href={studyHref("quiz", word.exam, filters)}>Kiểm tra từ {word.exam.toUpperCase()}</Link>
        </div>
      </div>}
  </main>;
}
