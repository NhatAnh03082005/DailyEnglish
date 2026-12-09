"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { getAdminVocabularySet, listAdminVocabularySets, listAdminVocabularySources, publishVocabularySet, saveVocabularySet } from "@/shared/api/generated/dailyEnglish";
import type { ExamType, VocabularySetDetail, VocabularySetPage, VocabularySetSourcePage, VocabularySetWord, VocabularySourceKind } from "@/shared/api/generated/model";
import { SetPagination, VocabularySetWordContents, vocabularySourceNames } from "@/features/vocabulary/VocabularySetContents";
import { StudyStatus } from "@/features/vocabulary/StudyPage";
import { useStudyRequest } from "@/features/vocabulary/use-study-request";
import styles from "@/features/vocabulary/vocabulary-sets.module.css";

type Draft = {
  id?: string;
  exam: ExamType;
  title: string;
  description: string;
  revision: number;
  publishedAt?: string | null;
  words: VocabularySetWord[];
};

const empty: Draft = { exam: "toeic", title: "", description: "", revision: 0, words: [] };
const timeout = () => ({ signal: AbortSignal.timeout(12000) });

function problem(data: unknown, fallback: string) {
  return data && typeof data === "object" && "message" in data && typeof data.message === "string" ? data.message : fallback;
}

export function AdminVocabularySets() {
  const [draft, setDraft] = useState<Draft>(empty);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [listPage, setListPage] = useState(1);
  const [sourcePage, setSourcePage] = useState(1);
  const [kind, setKind] = useState<VocabularySourceKind>();
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const getList = useCallback((options: RequestInit) => listAdminVocabularySets({ page: listPage }, options), [listPage]);
  const getSources = useCallback((options: RequestInit) => listAdminVocabularySources({ exam: draft.exam, kind, q: query, page: sourcePage }, options),
    [draft.exam, kind, query, sourcePage]);
  const sets = useStudyRequest<VocabularySetPage>(getList, 200);
  const sources = useStudyRequest<VocabularySetSourcePage>(getSources, 200);
  const chosen = new Set(draft.words.map(word => word.lemma));

  function edit(change: Partial<Draft>) {
    setDraft(previous => ({ ...previous, ...change }));
    setDirty(true); setNotice(""); setError("");
  }

  function apply(detail: VocabularySetDetail) {
    if (detail.set.exam !== draft.exam) setSourcePage(1);
    setDraft({ ...detail.set, words: detail.words });
    setDirty(false);
  }

  async function open(id: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await getAdminVocabularySet(id, timeout());
      if (result.status === 200) apply(result.data);
      else setError(problem(result.data, "Chưa mở được bộ từ."));
    } catch {
      setError("Chưa kết nối được máy chủ để mở bộ từ.");
    } finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = draft.id ?? crypto.randomUUID();
    if (!draft.id) setDraft(previous => ({ ...previous, id }));
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await saveVocabularySet(id, {
        title: draft.title, exam: draft.exam, description: draft.description, revision: draft.revision,
        occurrenceIds: draft.words.map(word => word.occurrenceId),
      }, timeout());
      if (result.status === 200 || result.status === 201) {
        apply(result.data); setNotice("Đã lưu bản nháp."); sets.retry();
      } else setError(problem(result.data, "Chưa lưu được bản nháp."));
    } catch {
      setError("Chưa xác nhận được bản nháp. Có thể bấm lưu lại.");
    } finally { setBusy(false); }
  }

  async function publish() {
    if (!draft.id || dirty) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await publishVocabularySet(draft.id, { revision: draft.revision }, timeout());
      if (result.status === 200) {
        apply(result.data); setNotice("Đã xuất bản bộ từ."); sets.retry();
      } else setError(problem(result.data, "Chưa xuất bản được bộ từ."));
    } catch {
      setError("Chưa xác nhận được xuất bản. Có thể bấm xuất bản lại.");
    } finally { setBusy(false); }
  }

  return <main className="page"><div className={`page-inner ${styles.sections}`}>
    <header className="page-head">
      <div><p className="eyebrow">Quản trị ETL</p><h1>Bộ từ TOEIC và IELTS</h1></div>
      <Link className="btn" href="/admin/etl">Về quản trị ETL</Link>
    </header>
    <section className="card card-pad">
      <div className="section-title"><h2>Danh sách bộ từ</h2>
        <button type="button" className="btn" disabled={busy} onClick={() => {
          setDraft(empty); setSourcePage(1); setDirty(false); setError(""); setNotice("");
        }}>Tạo bộ từ mới</button>
      </div>
      {!sets.data ? <StudyStatus error={sets.error} retry={sets.retry} /> : sets.data.items.length === 0 ? <p>Chưa có bộ từ.</p> :
        <ul className={styles.rows}>{sets.data.items.map(set => <li key={set.id}>
          <div><strong>{set.title}</strong><p>{set.exam.toUpperCase()} · {set.wordCount} từ · {set.publishedAt ? "Đã xuất bản" : "Bản nháp"}</p></div>
          <button className="btn" type="button" disabled={busy} onClick={() => void open(set.id)}
            aria-label={`Mở bộ từ ${set.title}`}>Mở</button>
        </li>)}</ul>}
      <SetPagination page={listPage} hasMore={sets.data?.hasMore} onPage={setListPage} />
    </section>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <div className={styles.editor}>
      <section className="card card-pad">
        <h2>{draft.publishedAt ? "Bộ từ đã xuất bản" : draft.revision ? "Chỉnh bản nháp" : "Tạo bản nháp"}</h2>
        <form onSubmit={save}>
          <fieldset className={styles.fields} disabled={busy || Boolean(draft.publishedAt)}>
            <label className="field">Kỳ thi
              <select value={draft.exam} disabled={draft.words.length > 0} onChange={event => {
                edit({ exam: event.target.value as ExamType }); setSourcePage(1);
              }}>
                <option value="toeic">TOEIC</option><option value="ielts">IELTS</option>
              </select>
            </label>
            <label className="field">Tên bộ từ<input required maxLength={120} value={draft.title}
              onChange={event => edit({ title: event.target.value })} /></label>
            <label className="field">Mô tả<textarea rows={3} maxLength={400} value={draft.description}
              onChange={event => edit({ description: event.target.value })} /></label>
          </fieldset>
          <h3>{draft.words.length} từ đã chọn</h3>
          {!draft.words.length && <p>Chọn ngữ cảnh từ danh sách từ đã trích.</p>}
          <ol className={styles.rows}>{draft.words.map(word => <li key={word.occurrenceId}>
            <VocabularySetWordContents word={word} />
            {!draft.publishedAt && <button type="button" className="btn" disabled={busy} aria-label={`Bỏ từ ${word.lemma}`}
              onClick={() => edit({ words: draft.words.filter(item => item.occurrenceId !== word.occurrenceId) })}>Bỏ</button>}
          </li>)}</ol>
          <div className="page-actions">
            {draft.publishedAt ? <Link className="btn btn-primary" href={`/app/vocabulary/sets/${draft.id}`}>Mở bộ từ đã xuất bản</Link> :
              <><button type="submit" className="btn btn-primary" disabled={busy || !draft.title.trim() || !draft.words.length}>Lưu bản nháp</button>
                <button className="btn" type="button" disabled={busy || dirty || !draft.revision} onClick={() => void publish()}>Xuất bản bộ từ</button></>}
          </div>
        </form>
      </section>
      {!draft.publishedAt && <section className="card card-pad">
        <h2>Từ đã trích · {draft.exam.toUpperCase()}</h2>
        <form className="page-actions" onSubmit={event => { event.preventDefault(); setQuery(searchInput.trim()); setSourcePage(1); }}>
          <label className="field">Tìm từ hoặc tên đề<input maxLength={120} value={searchInput}
            onChange={event => setSearchInput(event.target.value)} /></label>
          <label className="field">Nguồn từ<select value={kind ?? ""} onChange={event => {
            setKind((event.target.value || undefined) as VocabularySourceKind | undefined); setSourcePage(1);
          }}>
            <option value="">Tất cả nguồn</option>
            {Object.entries(vocabularySourceNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <button type="submit" className="btn">Tìm từ</button>
        </form>
        {!sources.data ? <StudyStatus error={sources.error} retry={sources.retry} /> : sources.data.items.length === 0 ?
          <p>Chưa có ngữ cảnh phù hợp.</p> : <ul className={styles.rows}>{sources.data.items.map(word => {
            const added = chosen.has(word.lemma);
            return <li key={word.occurrenceId}>
              <VocabularySetWordContents word={word} />
              <button className="btn" type="button" aria-label={added ? `Đã thêm ${word.lemma}` : `Thêm từ ${word.lemma}`}
                disabled={busy || added || draft.words.length >= 50}
                onClick={() => edit({ words: [...draft.words, word] })}>{added ? "Đã thêm" : "Thêm"}</button>
            </li>;
          })}</ul>}
        <SetPagination page={sourcePage} hasMore={sources.data?.hasMore} onPage={setSourcePage} />
      </section>}
    </div>
  </div></main>;
}
