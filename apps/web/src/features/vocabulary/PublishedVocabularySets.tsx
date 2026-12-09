"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { getPublishedVocabularySet, listPublishedVocabularySets } from "@/shared/api/generated/dailyEnglish";
import type { ExamType, VocabularySetDetail, VocabularySetPage } from "@/shared/api/generated/model";
import { StudyPage, StudyStatus } from "./StudyPage";
import { SetPagination, VocabularySetWordContents } from "./VocabularySetContents";
import { useStudyRequest } from "./use-study-request";
import styles from "./vocabulary-sets.module.css";

type Viewer = Parameters<typeof StudyPage>[0]["viewer"];
const root = "/app/vocabulary/sets";
const primary = (exam: ExamType) => exam === "ielts" ? "btn-red" : "btn-primary";

export function PublishedVocabularySets({ viewer, exam }: { viewer: Viewer; exam: ExamType }) {
  const [page, setPage] = useState(1);
  const getList = useCallback((options: RequestInit) => listPublishedVocabularySets({ exam, page }, options), [exam, page]);
  const sets = useStudyRequest<VocabularySetPage>(getList, 200);
  return <StudyPage viewer={viewer} active="vocabulary">
    <div className={`vocab-page ${exam}-library ${styles.sections}`}>
      <header className="page-head">
        <div><p className="eyebrow">Từ vựng {exam.toUpperCase()}</p><h1>Bộ từ đã xuất bản</h1></div>
        <Link className="btn" href={`/app/vocabulary/${exam}`}>Về thư viện cá nhân</Link>
      </header>
      <nav className="page-actions" aria-label="Chọn kỳ thi">
        {(["toeic", "ielts"] as const).map(value => <Link key={value}
          className={`btn ${value === exam ? primary(value) : ""}`} aria-current={value === exam ? "page" : undefined}
          href={`${root}?exam=${value}`}>{value.toUpperCase()}</Link>)}
      </nav>
      {!sets.data ? <StudyStatus error={sets.error} retry={sets.retry} /> :
        <section className="card card-pad" aria-label="Danh sách bộ từ">
          {!sets.data.items.length && <p>Chưa có bộ từ {exam.toUpperCase()} đã xuất bản.</p>}
          <ul className={styles.rows}>{sets.data.items.map(set => <li key={set.id}>
            <div><h2>{set.title}</h2>{set.description && <p>{set.description}</p>}<small>{set.wordCount} từ</small></div>
            <Link href={`${root}/${set.id}`} className={`btn ${primary(exam)}`}
              aria-label={`Mở bộ từ ${set.title}`}>Mở bộ từ</Link>
          </li>)}</ul>
          <SetPagination page={page} hasMore={sets.data.hasMore} onPage={setPage} />
        </section>}
    </div>
  </StudyPage>;
}

export function PublishedVocabularySet({ viewer, id }: { viewer: Viewer; id: string }) {
  const getSet = useCallback(async (options: RequestInit) => {
    const result = await getPublishedVocabularySet(id, options);
    return result.status === 404 ? { status: 200, data: null } : result;
  }, [id]);
  const detail = useStudyRequest<VocabularySetDetail | null>(getSet, 200);
  const exam = detail.data?.set.exam;
  return <StudyPage viewer={viewer} active="vocabulary">
    <div className={`vocab-page ${exam ?? "toeic"}-library ${styles.sections}`}>
      <header className="page-head">
        <div>{exam && <p className="eyebrow">{exam.toUpperCase()} · {detail.data?.set.wordCount} từ</p>}
          <h1>{detail.data?.set.title ?? "Bộ từ vựng"}</h1>
          {detail.data?.set.description && <p>{detail.data.set.description}</p>}</div>
        <Link className="btn" href={exam ? `${root}?exam=${exam}` : root}>Về danh sách bộ từ</Link>
      </header>
      {detail.data === undefined ? <StudyStatus error={detail.error} retry={detail.retry} /> :
        detail.data === null ? <p className="card card-pad">Bộ từ này chưa có trong thư viện.</p> :
          <section className="card card-pad" aria-label="Từ trong bộ">
            <ol className={styles.rows}>{detail.data.words.map(word => <li key={word.occurrenceId}>
              <div><VocabularySetWordContents word={word} />
                {(word.definition || word.example) && <details>
                  <summary>Định nghĩa và ví dụ</summary>
                  {word.definition && <p lang="en">{word.definition}</p>}
                  {word.example && <p lang="en">{word.example}</p>}
                </details>}
              </div>
            </li>)}</ol>
          </section>}
    </div>
  </StudyPage>;
}
