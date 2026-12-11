"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { listAttemptVocabulary, saveVocabularyWord } from "@/shared/api/generated/dailyEnglish";
import type { AttemptVocabularyPage, AttemptWordSource, VocabularySourceKind } from "@/shared/api/generated/model";
import { useStudyRequest } from "@/features/vocabulary/use-study-request";
import styles from "./AttemptVocabularyPanel.module.css";

const sources = { question: "Câu hỏi", passage: "Đoạn đọc", transcript: "Transcript" };

export function AttemptVocabularyPanel({ attemptId, exam }: { attemptId: string; exam?: string }) {
  const [open, setOpen] = useState(false);
  return <details className={`card card-pad ${styles.panel}`} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Từ vựng trong bài</summary>
    {open && <VocabularySources key={attemptId} attemptId={attemptId} exam={exam} />}
  </details>;
}

function VocabularySources({ attemptId, exam }: { attemptId: string; exam?: string }) {
  const [kind, setKind] = useState<VocabularySourceKind>();
  const [page, setPage] = useState(1);
  const [saved, setSaved] = useState<string[]>([]);
  const [saving, setSaving] = useState<string>();
  const [error, setError] = useState("");
  const get = useCallback((options: RequestInit) => listAttemptVocabulary(attemptId, { kind, page }, options),
    [attemptId, kind, page]);
  const words = useStudyRequest<AttemptVocabularyPage>(get, 200);

  async function save(word: AttemptWordSource) {
    setSaving(word.lemma);
    setError("");
    try {
      const reply = await saveVocabularyWord({ exam: word.exam, lemma: word.lemma, sourceAttemptId: attemptId,
        sourceQuestionId: word.sourceQuestionId, sourceOccurrenceId: word.id }, { signal: AbortSignal.timeout(10000) });
      if (reply.status !== 201) throw Error("save");
      setSaved(previous => [...previous, word.lemma]);
    } catch {
      setError(`Chưa lưu được từ “${word.lemma}”. Hãy thử lại.`);
    } finally {
      setSaving(undefined);
    }
  }

  return <div>
    <div className={`page-actions ${styles.toolbar}`}>
      <label className="field">Nguồn từ
        <select value={kind ?? ""} onChange={event => { setKind(event.target.value as VocabularySourceKind || undefined); setPage(1); }}>
          <option value="">Tất cả nguồn</option>
          {Object.entries(sources).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {exam && <Link className="btn" href={`/app/vocabulary/${exam}`}>Mở thư viện từ đã lưu</Link>}
    </div>
    {error && <p role="alert">{error}</p>}
    {words.error ? <p role="alert">{words.error} <button className="btn" onClick={words.retry}>Tải lại</button></p>
      : !words.data ? <p role="status">Đang tải từ vựng…</p>
        : words.data.items.length === 0 && <p>Chưa có từ trong nguồn này.</p>}
    {Boolean(words.data?.items.length) && <ul className={styles.list}>{words.data?.items.map(word => {
      const isSaved = word.isSaved || saved.includes(word.lemma);
      return <li className={styles.word} key={word.id}>
        <div><strong lang="en">{word.lemma}</strong> <small>{word.phonetic}{word.partOfSpeech && ` · ${word.partOfSpeech}`}</small>
          <p className={styles.meaning}>{word.meaning}</p>
          <p className={styles.context} lang="en">{word.context}</p>
          <small>{sources[word.kind]}{word.frequency > 1 ? ` · ${word.frequency} lần trong ngữ cảnh này` : ""}</small>
        </div>
        <button type="button" className={`btn ${styles.save}`} disabled={isSaved || Boolean(saving)}
          aria-label={isSaved ? `Đã lưu ${word.lemma}` : `Lưu từ ${word.lemma}`} onClick={() => void save(word)}>
          {isSaved ? "Đã lưu" : saving === word.lemma ? "Đang lưu…" : "Lưu từ"}
        </button>
      </li>;
    })}</ul>}
    {(page > 1 || words.data?.hasMore) && <div className="page-actions">
      <button type="button" className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>Trang {page}</span>
      <button type="button" className="btn" disabled={!words.data?.hasMore} onClick={() => setPage(page + 1)}>Trang sau</button>
    </div>}
  </div>;
}
