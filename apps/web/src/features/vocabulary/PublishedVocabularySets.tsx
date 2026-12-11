"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getReadPublishedVocabularyWordAudioUrl, getPublishedVocabularySet,
  listPublishedVocabularySets, savePublishedVocabularyWord } from "@/shared/api/generated/dailyEnglish";
import type { ExamType, VocabularySetDetail, VocabularySetPage, VocabularySetWord } from "@/shared/api/generated/model";
import { StudyPage, StudyStatus } from "./StudyPage";
import { SetPagination, VocabularySetWordContents } from "./VocabularySetContents";
import { useStudyRequest } from "./use-study-request";
import { studyHref } from "./study-options";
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
        <div className="page-actions">
          {exam && <Link className={`btn ${primary(exam)}`} href={studyHref("quiz", exam, {}, undefined, id)}>Ôn ngay</Link>}
          <Link className="btn" href={exam ? `${root}?exam=${exam}` : root}>Về danh sách bộ từ</Link>
        </div>
      </header>
      {detail.data === undefined ? <StudyStatus error={detail.error} retry={detail.retry} /> :
        detail.data === null ? <p className="card card-pad">Bộ từ này chưa có trong thư viện.</p> :
          <PublishedWordList key={id} detail={detail.data} />}
    </div>
  </StudyPage>;
}

function PublishedWordList({ detail }: { detail: VocabularySetDetail }) {
  const { set, words } = detail;
  const [saved, setSaved] = useState(() => new Set(detail.savedLemmas ?? []));
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = player.current;
    return () => element?.pause();
  }, []);

  async function save(word: VocabularySetWord) {
    const key = word.occurrenceId;
    setPending(current => new Set([...current, key]));
    setErrors(current => ({ ...current, [key]: "" }));
    try {
      const result = await savePublishedVocabularyWord(set.id, { occurrenceId: key }, { signal: AbortSignal.timeout(10000) });
      if (result.status !== 201) throw new Error("save");
      setSaved(current => new Set([...current, word.lemma]));
    } catch {
      setErrors(current => ({ ...current, [key]: "Chưa lưu được từ. Vui lòng thử lại." }));
    } finally {
      setPending(current => new Set([...current].filter(id => id !== key)));
    }
  }

  function listen(word: VocabularySetWord) {
    const element = player.current;
    if (!element) return;
    const key = word.occurrenceId;
    setErrors(current => ({ ...current, [key]: "" }));
    element.src = getReadPublishedVocabularyWordAudioUrl(set.id, key);
    const src = element.src;
    void element.play().catch(error => {
      if (element.src === src && !(error instanceof DOMException && error.name === "AbortError"))
        setErrors(current => ({ ...current, [key]: "Chưa phát được audio. Vui lòng thử lại." }));
    });
  }

  return <section className="card card-pad" aria-label="Từ trong bộ">
    <audio ref={player} preload="none" />
    <ol className={styles.rows}>{words.map(word => <li key={word.occurrenceId}>
      <div><VocabularySetWordContents word={word} />
        {(word.definition || word.example) && <details>
          <summary>Định nghĩa và ví dụ</summary>
          {word.definition && <p lang="en">{word.definition}</p>}
          {word.example && <p lang="en">{word.example}</p>}
        </details>}
        {errors[word.occurrenceId] && <p role="alert">{errors[word.occurrenceId]}</p>}
      </div>
      <div className={styles.wordActions}>
        {word.hasAudio && <button className="btn btn-sm" type="button" aria-label={`Nghe phát âm ${word.lemma}`}
          onClick={() => listen(word)}>Nghe</button>}
        <button className="btn btn-sm" type="button" aria-label={`${saved.has(word.lemma) ? "Đã lưu" : "Lưu"} ${word.lemma}`}
          disabled={saved.has(word.lemma) || pending.has(word.occurrenceId)} onClick={() => void save(word)}>
          {saved.has(word.lemma) ? "Đã lưu" : pending.has(word.occurrenceId) ? "Đang lưu…" : "Lưu từ"}
        </button>
      </div>
    </li>)}</ol>
  </section>;
}
