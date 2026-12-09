import type { VocabularySetWord } from "@/shared/api/generated/model";
import styles from "./vocabulary-sets.module.css";

export const vocabularySourceNames = { question: "Câu hỏi", passage: "Đoạn đọc", transcript: "Transcript" };

export function VocabularySetWordContents({ word }: { word: VocabularySetWord }) {
  return <div className={styles.word}>
    <div><strong lang="en">{word.lemma}</strong> <small>{word.phonetic}{word.partOfSpeech && ` · ${word.partOfSpeech}`}</small></div>
    <p>{word.meaning}</p>
    <p lang="en">{word.context}</p>
    <small>{vocabularySourceNames[word.kind]} · {word.sourceTitle} · Phiên bản {word.versionNumber}
      {word.frequency > 1 && ` · ${word.frequency} lần trong ngữ cảnh`}</small>
  </div>;
}

export function SetPagination({ page, hasMore, onPage }: { page: number; hasMore?: boolean; onPage: (page: number) => void }) {
  if (page === 1 && !hasMore) return null;
  return <div className="page-actions">
    <button type="button" className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Trang trước</button>
    <span>Trang {page}</span>
    <button type="button" className="btn" disabled={!hasMore} onClick={() => onPage(page + 1)}>Trang sau</button>
  </div>;
}
