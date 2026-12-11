"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { PracticeSourceCredit } from "@/features/practice/PracticeSourceCredit";
import { PassageDocuments } from "@/features/practice/PassageDocuments";
import type { PracticeSource, ReadingTable } from "@/shared/api/generated/model";
import styles from "./EtlJobs.module.css";

const endpoint = "/api/backend/admin/etl/jobs";
const statuses = { queued: "Đang chờ", collecting: "Đang lấy từ Study4", discovered: "Đã tìm đề", running: "Đang xử lý",
  staged: "Chờ duyệt", failed: "Thất bại", approved: "Đã duyệt", rejected: "Đã từ chối", published: "Đã xuất bản" };
const connectorSources = [
  { name: "Study4 · TOEIC", code: "study4" },
  { name: "DOL Tự Học · IELTS", code: "dol" },
];
const connectorOptions = (code: string) => [
  { key: `${code}-sample-test`, label: "Đề đơn · Fixture DailyEnglish" },
  { key: `${code}-sample-collection`, label: "Collection · Fixture DailyEnglish" },
  { key: `${code}-import-test`, label: "Đề đơn · Gói đã cấp quyền" },
  { key: `${code}-import-collection`, label: "Collection · Gói đã cấp quyền" },
];
const connectorNames = new Map(connectorSources.flatMap(({ name, code }) =>
  connectorOptions(code).map(({ key, label }) => [key, `${name} · ${label}`] as const)));
const revisedStudy4 = "study4-sample-collection-revised";
connectorNames.set(revisedStudy4, "Study4 · TOEIC · Collection · Bản sửa Listening");
const dolReadingUrl = "dol-url-reading";
const dolListeningUrl = "dol-url-listening";
const dolCollectionUrl = "dol-url-collection";
const study4Batch = "study4-crawl-batch";
const study4Test = "study4-crawl-test";
const study4Collections = [["lr-1", "TOEIC LR Collection 1"], ["lr-2", "TOEIC LR Collection 2"],
  ["lr-3", "TOEIC LR Collection 3"], ["lr-4", "TOEIC LR Collection 4"], ["sample", "Sample TOEIC"],
  ["sample-old", "Sample TOEIC · Cấu trúc cũ"]];
connectorNames.set(dolReadingUrl, "DOL Tự Học · URL đề Reading");
connectorNames.set(dolListeningUrl, "DOL Tự Học · URL đề Listening toàn bài");
connectorNames.set(dolCollectionUrl, "DOL Tự Học · URL bộ đề IELTS");
connectorNames.set(study4Batch, "Study4 · Crawl bộ đề TOEIC");
connectorNames.set(study4Test, "Study4 · Đề TOEIC");
type Job = { id: string; fixture: string; status: keyof typeof statuses; attempts: number; createdAt: string; error?: string;
  requestedSourceUrl?: string; study4BatchId?: string; study4DiscoveredCount?: number };
type CollectionTest = Pick<Job, "id" | "fixture" | "status" | "requestedSourceUrl" | "study4BatchId">;
type ReviewSummary = { pendingReviewCount: number; approvedCount: number };
type CollectionReviewResult = {
  approvedCount?: number;
  publishedCount?: number;
  failures?: { jobId: string; requestedSourceUrl?: string; error?: { message?: string } }[];
};
type ReviewAction = "approve" | "reject" | "publish" | "approve-all" | "publish-all";
type StoredObject = { sha256: string; objectKey: string; size: number };
type Question = { prompt: string; options?: string[]; correctIndex?: number; explanation: string;
  type?: string; acceptedAnswers?: string[]; maxWords?: number };
type DraftV1 = { schemaVersion: 1; title: string; questions: Question[] };
type DraftV2 = { schemaVersion: 2; kind: "test" | "collection"; title: string;
  assets: (StoredObject & { id: string; contentType: string })[];
  tests: { sourceTestId: string; title: string; exam: string; skill: string; track?: string; fullListeningAudioId?: string;
    sections: { number: number; title: string; groups: { id: string; title: string; passage?: string[]; tables?: ReadingTable[];
      listening?: { audioId: string; imageId?: string; transcript: string[] }; questions: Question[] }[] }[] }[] };
type PublicationItem = { sourceTestId: string; status: "new" | "update" | "duplicate" | "published";
  versionNumber: number | null; exam: string; skill: string; track: string | null; part: number };
type Detail = Job & {
  draft: DraftV1 | DraftV2 | null;
  rejectionReason?: string;
  reviewedAt?: string;
  source?: PracticeSource;
  sourceSnapshot?: StoredObject;
  import?: { sourceUrl: string; parserVersion: string; importedAt: string };
  replayOfJobId?: string;
  canRetry?: boolean;
  study4CollectionTests?: CollectionTest[];
  publication?: { versionNumber: number; publishedAt: string };
  publicationItems?: PublicationItem[];
};

const jobDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

function jobName(job: Pick<Job, "fixture" | "requestedSourceUrl">) {
  const source = job.requestedSourceUrl ?? "";
  if (job.fixture === study4Test) {
    const collection = /\/toeic-lr-collection-(\d+)-test-(\d+)\/?$/.exec(source);
    if (collection) return `TOEIC LR Collection ${collection[1]} · Test ${collection[2]}`;
    const sample = /\/(old-format-)?sample-toeic-test-(\d+)\/?$/.exec(source);
    if (sample) return `Sample TOEIC${sample[1] ? " · Cấu trúc cũ" : ""} · Test ${sample[2]}`;
  }
  if (job.fixture === dolReadingUrl || job.fixture === dolListeningUrl) {
    const cam = /-ielts-(\d+)-test-(\d+)-(reading|listening)(?:-|$)/.exec(source);
    if (cam) return `DOL · CAM Inspired ${cam[1]} · ${cam[3] === "reading" ? "Reading" : "Listening"} Test ${cam[2]}`;
  }
  return connectorNames.get(job.fixture) ?? job.fixture;
}

const jobStatusColors: Partial<Record<Job["status"], string>> = {
  collecting: "toeic", running: "toeic", discovered: "toeic", staged: "gold",
  approved: "green", published: "green", failed: "ielts", rejected: "ielts",
};

function Questions({ questions }: { questions: Question[] }) {
  return <ol>{questions.map((question, index) => <li key={index}>
    <p><strong>{question.prompt}</strong>{question.type && <> · {question.type}</>}</p>
    {question.options && <ol type="A">{question.options.map((option, choice) =>
      <li key={choice}>{option}{choice === question.correctIndex && " ✓"}</li>)}</ol>}
    {question.acceptedAnswers && <p>Đáp án · {question.acceptedAnswers.join(" / ")} · Tối đa {question.maxWords} từ</p>}
    <p>{question.explanation}</p>
  </li>)}</ol>;
}

const skills = { reading: "Reading", listening: "Listening", "listening-reading": "Listening và Reading" };

function MediaPreview({ jobId, audioId, imageId, title }: { jobId: string; audioId: string; imageId?: string; title: string }) {
  const [audioError, setAudioError] = useState(false);
  const [imageError, setImageError] = useState(false);
  return <div>
    <audio aria-label={`Nghe ${title}`} controls preload="none"
      src={`${endpoint}/${jobId}/media/${audioId}`} onError={() => setAudioError(true)} />
    {audioError && <p role="alert">Chưa phát được audio {audioId}.</p>}
    {imageId && <Image src={`${endpoint}/${jobId}/media/${imageId}`} alt={`Ảnh minh họa · ${title}`}
      unoptimized width={480} height={360} style={{ display: "block", maxWidth: "100%", height: "auto" }}
      onError={() => setImageError(true)} />}
    {imageError && <p role="alert">Chưa tải được ảnh {imageId}.</p>}
  </div>;
}

const publicationLabels = { new: "Đề mới", update: "Bản cập nhật", duplicate: "Trùng nội dung", published: "Đã xuất bản" };

function StagedDraft({ draft, jobId, publicationItems }: { draft: DraftV2; jobId: string; publicationItems?: PublicationItem[] }) {
  return <>
    <p>{draft.kind === "collection" ? "Collection" : "Đề đơn"} · {draft.tests.length} đề · {draft.assets.length} tệp media</p>
    {draft.tests.map(test => {
      const item = publicationItems?.find(entry => entry.sourceTestId === test.sourceTestId);
      const library = new URLSearchParams({ exam: test.exam, q: test.title });
      if (test.exam === "toeic") library.set("part", String(item?.part || test.sections[0].number));
      if (test.exam === "ielts") {
        library.set("skill", test.skill);
        if (test.track) library.set("track", test.track);
        if (item?.part) library.set("part", String(item.part));
      }
      return <details key={test.sourceTestId}>
      <summary>{test.title} · {test.exam.toUpperCase()} {skills[test.skill as keyof typeof skills] ?? test.skill}
        {test.track === "academic" ? " · Academic" : test.track === "general" ? " · General Training" : ""}</summary>
      {item && <p>{publicationLabels[item.status]}{item.versionNumber && <> · Phiên bản {item.versionNumber}</>}
        {item.status === "published" && <> · <Link className="text-link" href={`/app/practice?${library}`}>Mở thư viện</Link></>}</p>}
      {test.fullListeningAudioId && <details>
        <summary>Audio Listening toàn bài</summary>
        <MediaPreview jobId={jobId} audioId={test.fullListeningAudioId} title="Listening toàn bài" />
      </details>}
      {test.sections.map(section => <section key={section.number}>
        <h3>{section.title}</h3>
        {section.groups.map(group => <div key={group.id}>
          <h4>{group.title}</h4>
          {group.passage && <PassageDocuments passage={{ documents: group.passage, tables: group.tables }} />}
          {group.listening && <details>
            <summary>Media và transcript</summary>
            <MediaPreview key={jobId} jobId={jobId} audioId={group.listening.audioId} imageId={group.listening.imageId} title={group.title} />
            {group.listening.transcript.length === 0 && <p>Nguồn chưa có transcript cho đoạn nghe này.</p>}
            {group.listening.transcript.map((line, index) => <p key={index}>{line}</p>)}
          </details>}
          <Questions questions={group.questions} />
        </div>)}
      </section>)}
    </details>;
    })}
    {draft.assets.length > 0 && <details><summary>Tệp media trên S3</summary>
      <ul>{draft.assets.map(asset => <li key={asset.id}>
        {asset.id} · {asset.contentType} · {asset.size} byte<br />
        <code style={{ overflowWrap: "anywhere" }}>{asset.objectKey}</code>
      </li>)}</ul>
    </details>}
  </>;
}

export function EtlJobs() {
  const [jobs, setJobs] = useState<Job[]>();
  const [detail, setDetail] = useState<Detail>();
  const [fixture, setFixture] = useState(study4Batch);
  const [sourceUrl, setSourceUrl] = useState("");
  const [study4Collection, setStudy4Collection] = useState("lr-1");
  const usesSourceUrl = fixture === dolReadingUrl || fixture === dolListeningUrl || fixture === dolCollectionUrl;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [historySource, setHistorySource] = useState("");
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary | null>();
  const [collectionNotice, setCollectionNotice] = useState("");
  const [collectionError, setCollectionError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reason, setReason] = useState("");
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const detailTrigger = useRef<HTMLButtonElement>(null);
  const detailId = detail?.id;
  const collectionTests = detail?.study4CollectionTests?.map(test => jobs?.find(job => job.id === test.id) ?? test) ?? [];
  const pendingReviewCount = reviewSummary?.pendingReviewCount ?? 0;
  const approvedCount = reviewSummary?.approvedCount ?? 0;
  useEffect(() => {
    if (!detailId) {
      detailTrigger.current?.focus();
      detailTrigger.current = null;
      return;
    }
    detailHeading.current?.focus({ preventScroll: true });
    detailHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [detailId]);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const query = new URLSearchParams({ source: historySource });
      const response = await fetch(`${endpoint}?${query}`, { cache: "no-store", signal });
      if (!response.ok) throw Error("list");
      const nextJobs: Job[] = await response.json();
      if (signal?.aborted) return;
      setJobs(nextJobs);
      setError("");
    } catch {
      if (!signal?.aborted) setError("Không tải được danh sách job. Kiểm tra phiên đăng nhập và kết nối.");
    }
  }, [historySource]);
  const refreshReviewSummary = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`${endpoint}/review-summary`, { cache: "no-store", signal });
      if (!response.ok) throw Error("collection");
      const summary: ReviewSummary = await response.json();
      if (!signal?.aborted) setReviewSummary(summary);
    } catch {
      if (!signal?.aborted) setReviewSummary(null);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const refreshScreen = () => {
      void refresh(controller.signal);
      if (!reviewBusy) void refreshReviewSummary(controller.signal);
    };
    const initial = window.setTimeout(refreshScreen, 0);
    const timer = window.setInterval(refreshScreen, 2500);
    return () => { controller.abort(); window.clearTimeout(initial); window.clearInterval(timer); };
  }, [refresh, refreshReviewSummary, reviewBusy]);

  async function create() {
    setBusy(true);
    setCollectionNotice("");
    setCollectionError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixture, ...(usesSourceUrl ? { sourceUrl: sourceUrl.trim() } : {}),
          ...(fixture === study4Batch ? { collection: study4Collection } : {}) }) });
      if (!response.ok) {
        const issue: { message?: string } = await response.json().catch(() => ({}));
        setError(issue.message ?? "Chưa tạo được job.");
        return;
      }
      if (fixture === study4Batch) {
        setCollectionNotice("Đã tạo lượt crawl. Bạn có thể xem tiến độ trong Lịch sử job.");
      }
      if (fixture === dolCollectionUrl) {
        setCollectionNotice("Đã tạo lượt nhập bộ đề DOL. Bạn có thể xem tiến độ trong Lịch sử job.");
      }
      await Promise.all([refresh(), refreshReviewSummary()]);
    } catch { setError("Chưa tạo được job."); }
    finally { setBusy(false); }
  }

  const open = useCallback(async (id: string, reset = true, signal?: AbortSignal) => {
    try {
      const response = await fetch(`${endpoint}/${id}`, { cache: "no-store", signal });
      if (!response.ok) throw Error("detail");
      setDetail(await response.json());
      if (reset) { setReason(""); setReviewError(""); }
    } catch { if (!signal?.aborted) setReviewError("Chưa mở được chi tiết job."); }
  }, []);

  const pendingId = detail && ["queued", "collecting", "running"].includes(detail.status) ? detail.id : undefined;
  const pendingJob = jobs?.find(job => job.id === pendingId);
  const currentStatus = pendingJob?.status;
  const currentError = pendingJob?.error;
  useEffect(() => {
    if (!pendingId || !currentStatus || (currentStatus === detail?.status && currentError === detail?.error)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => void open(pendingId, false, controller.signal), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [pendingId, currentStatus, currentError, detail?.status, detail?.error, open]);

  function sendReview(action: ReviewAction, id?: string) {
    return fetch(`${endpoint}/${id ? `${id}/` : ""}${action}`, {
      method: "POST", signal: AbortSignal.timeout(action === "publish-all" ? 185000 : action === "publish" ? 65000 : 12000),
      ...(action === "reject" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) } : {}),
    });
  }

  async function review(action: "approve" | "reject" | "publish") {
    if (!detail) return;
    setReviewBusy(true);
    setReviewError("");
    try {
      const response = await sendReview(action, detail.id);
      if (response.status === 409) {
        const issue: { message?: string } = await response.json();
        await open(detail.id, false);
        setReviewError(issue.message ?? "Trạng thái job đã thay đổi. Hãy kiểm tra lại bản nháp.");
        return;
      }
      if (!response.ok) throw Error("review");
      await Promise.all([open(detail.id), refresh(), refreshReviewSummary()]);
    } catch {
      setReviewError("Chưa xác nhận được thao tác. Hãy thử lại hoặc mở lại chi tiết job.");
    } finally { setReviewBusy(false); }
  }

  async function reviewAll(action: "approve-all" | "publish-all") {
    setReviewBusy(true);
    setCollectionError("");
    setCollectionNotice(action === "publish-all" ? "Đang xuất bản các đề đã duyệt…" : "Đang duyệt các đề…");
    try {
      const response = await sendReview(action);
      if (!response.ok) throw Error("collection review");
      const result: CollectionReviewResult = await response.json();
      if (result.approvedCount !== undefined) {
        setCollectionNotice(result.approvedCount > 0
          ? `Đã duyệt ${result.approvedCount} đề.`
          : "Hiện không còn bản nháp chờ duyệt.");
      }
      if (result.publishedCount !== undefined) {
        setCollectionNotice(result.publishedCount > 0 ? `Đã xuất bản ${result.publishedCount} đề.`
          : result.failures?.length ? "" : "Hiện không còn bản nháp đã duyệt để xuất bản.");
        if (result.failures?.length) {
          const issues = result.failures.map(({ jobId, requestedSourceUrl, error }) => {
            const job = jobs?.find(item => item.id === jobId);
            const label = job ? jobName(job) : requestedSourceUrl ?? jobId;
            return `${label} · ${error?.message ?? "Chưa thể xuất bản."}`;
          });
          setCollectionError(`Chưa xuất bản được ${issues.length} đề. ${issues.join(" ")}`);
        }
      }
    } catch {
      setCollectionNotice("");
      setCollectionError("Chưa xác nhận được kết quả. Kiểm tra số đề còn lại rồi thử lại.");
    } finally {
      await Promise.all([refresh(), refreshReviewSummary(), detailId ? open(detailId, false) : undefined]);
      setReviewBusy(false);
    }
  }

  async function rerun(id: string, action: "replay" | "retry") {
    setReviewBusy(true);
    setReviewError("");
    try {
      const response = await fetch(`${endpoint}/${id}/${action}`, { method: "POST", signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw Error("replay");
      const replayed: { id: string } = await response.json();
      await Promise.all([open(replayed.id), refresh()]);
    } catch { setReviewError(action === "replay" ? "Chưa tạo được job phân tích lại." : "Chưa tạo được job thử lại."); }
    finally { setReviewBusy(false); }
  }

  return <div className={styles.layout}>
    <header className="etl-hero"><div><span className="soft-label">ADMIN · ETL</span>
      <h1>Điều phối dữ liệu đề thi</h1><p>Nhập đề đơn và bộ đề TOEIC, IELTS vào staging để kiểm tra nội dung.</p></div>
      <div className="page-actions"><Link className="btn" href="/admin/etl/word-sets">Quản lý bộ từ</Link>
        <Link className="btn" href="/">Về trang chủ</Link></div></header>
    <section className="card card-pad"><h2>Tạo ETL job</h2>
      <div className={styles.launchFields}>
        <label className="field">Nguồn dữ liệu<select value={fixture} disabled={busy || reviewBusy}
          onChange={event => setFixture(event.target.value)}>
          <option value={study4Batch}>Study4 · Crawl bộ đề TOEIC</option>
          <option value={dolReadingUrl}>DOL Tự Học · URL đề Reading</option>
          <option value={dolListeningUrl}>DOL Tự Học · URL đề Listening toàn bài</option>
          <option value={dolCollectionUrl}>DOL Tự Học · URL bộ đề IELTS</option>
          <option value="wikibooks-b2-prepositions">Wikibooks · Giới từ tiếng Anh</option>
          <optgroup label="Gói tệp đã cấp quyền">
            {connectorSources.flatMap(({ code }) => connectorOptions(code)).filter(({ key }) => key.includes("-import-"))
              .map(({ key }) => <option key={key} value={key}>{connectorNames.get(key)}</option>)}
          </optgroup>
          <optgroup label="Dữ liệu mẫu để kiểm thử">
            <option value="office-sentences">Office Sentences</option>
            <option value="office-sentences-revised">Office Sentences · Bản sửa</option>
            <option value="practice-single-v2">Đề đơn mẫu · TOEIC Part 6</option>
            <option value="practice-collection-v2">Collection mẫu · TOEIC và IELTS</option>
            <option value="invalid-sentences">Fixture có lỗi</option>
            {connectorSources.flatMap(({ code }) => connectorOptions(code)).filter(({ key }) => key.includes("-sample-"))
              .map(({ key }) => <option key={key} value={key}>{connectorNames.get(key)}</option>)}
            <option value={revisedStudy4}>{connectorNames.get(revisedStudy4)}</option>
          </optgroup>
        </select></label>
        {fixture === study4Batch && <label className="field">Bộ đề Study4
          <select value={study4Collection} disabled={busy || reviewBusy} onChange={event => {
            setStudy4Collection(event.target.value);
            setCollectionNotice("");
            setCollectionError("");
          }}>
            {study4Collections.map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
        </label>}
        {usesSourceUrl && <label className="field">{fixture === dolCollectionUrl ? "URL bộ đề IELTS" :
          fixture === dolListeningUrl ? "URL đề Listening toàn bài" : "URL đề Reading hoặc passage"}
          <input type="url" value={sourceUrl} onChange={event => setSourceUrl(event.target.value)}
            placeholder="https://tuhoc.dolenglish.vn/…" maxLength={1000} />
        </label>}
        <button type="button" className="btn btn-primary" disabled={busy || reviewBusy || usesSourceUrl && !sourceUrl.trim()}
          onClick={() => void create()}>
          {fixture === "wikibooks-b2-prepositions" ? "Nhập từ Wikibooks" :
            fixture === study4Batch ? "Crawl đề mới" :
              fixture === dolCollectionUrl ? "Nhập bộ đề từ URL" :
                usesSourceUrl ? "Lấy đề từ URL" : fixture.includes("-import-") ? "Nhập gói dữ liệu" : "Chạy import mẫu"}
        </button>
      </div>
      {fixture === study4Batch && <p className={styles.launchHint}>Bật bộ thu thập Study4 trên laptop. Đề mới sẽ xuất hiện ở trạng thái Chờ duyệt.</p>}
    </section>
    <section className="card card-pad" aria-labelledby="etl-review-heading">
      <div className={styles.collectionActions}>
        <div>
          <h2 id="etl-review-heading">Duyệt và xuất bản</h2>
          <p>Áp dụng cho tất cả nguồn dữ liệu, kể cả khi lịch sử đang được lọc.</p>
        </div>
        <div className="page-actions">
          <button type="button" className={pendingReviewCount > 0 && approvedCount === 0 ? "btn btn-primary" : "btn"}
            disabled={busy || reviewBusy || pendingReviewCount === 0}
            onClick={() => void reviewAll("approve-all")}>Duyệt tất cả ({pendingReviewCount})</button>
          <button type="button" className={approvedCount > 0 ? "btn btn-primary" : "btn"}
            disabled={busy || reviewBusy || approvedCount === 0}
            onClick={() => void reviewAll("publish-all")}>Xuất bản tất cả ({approvedCount})</button>
        </div>
      </div>
      {reviewSummary === undefined && <p role="status">Đang tải số bản nháp…</p>}
      {reviewSummary === null && <p role="alert">Chưa tải được số bản nháp.</p>}
      {collectionNotice && <p role="status">{collectionNotice}</p>}
      {collectionError && <p role="alert">{collectionError}</p>}
    </section>
    {error && <p role="alert">{error}</p>}
    {!detail && reviewError && <p role="alert">{reviewError}</p>}
    <section className="card card-pad"><div className={styles.collectionActions}><h2>Lịch sử job</h2>
      <label className="field">Lọc nguồn dữ liệu
        <select value={historySource} disabled={busy || reviewBusy} onChange={event => {
          setJobs(undefined);
          setHistorySource(event.target.value);
        }}>
          <option value="">Tất cả nguồn</option>
          <option value="study4">Study4 · TOEIC</option>
          <option value="dol">DOL Tự Học · IELTS</option>
          <option value="wikibooks">Wikibooks</option>
          <option value="dailyenglish">Dữ liệu mẫu DailyEnglish</option>
        </select>
      </label></div>
      {!jobs && <p role="status">Đang tải…</p>}
      {jobs?.length === 0 && <p>Chưa có job nào.</p>}
      {jobs?.map(job => <div key={job.id} className={styles.jobRow}>
        <div className={styles.jobInfo}><strong>{jobName(job)}</strong>
          <small><time dateTime={job.createdAt}>{jobDate.format(new Date(job.createdAt))}</time> · {job.attempts} lần xử lý</small>
          {job.error && <small data-error>{job.error}</small>}</div>
        <span className={`tag ${styles.jobStatus} ${jobStatusColors[job.status] ?? ""}`}>{statuses[job.status]}</span>
        <button type="button" className="btn" disabled={reviewBusy} onClick={event => {
          detailTrigger.current = event.currentTarget;
          void open(job.id);
        }}>Chi tiết</button>
      </div>)}
    </section>
    {detail && <section className={`card card-pad ${styles.detail}`} aria-label="Chi tiết ETL">
      <div className="section-title"><h2 ref={detailHeading} tabIndex={-1} className={styles.detailHeading}>
        {detail.draft?.title ?? jobName(detail)}</h2>
        <button type="button" className="btn" disabled={reviewBusy} onClick={() => setDetail(undefined)}>Đóng chi tiết</button></div>
      <p>{statuses[detail.status]} · {detail.attempts} lần xử lý</p>
      {reviewError && <p role="alert">{reviewError}</p>}
      {detail.status === "staged" && detail.draft && <button type="button" className="btn btn-primary" disabled={reviewBusy}
        onClick={() => void review("approve")}>Duyệt bản nháp</button>}
      {detail.status === "approved" && <button type="button" className="btn btn-primary" disabled={reviewBusy}
        onClick={() => void review("publish")}>Xuất bản đề</button>}
      {detail.study4DiscoveredCount != null && <section aria-label={detail.fixture === dolCollectionUrl ? "Tiến độ nhập bộ đề DOL" : "Tiến độ crawl Study4"}>
        <p>Tìm được {detail.study4DiscoveredCount} đề. Tạo {collectionTests.filter(job => job.study4BatchId === detail.id).length} job mới.</p>
        {collectionTests.length > 0 && <h3>Các đề trong bộ</h3>}
        {collectionTests.map(job => <div key={job.id} className={styles.jobRow}>
          <strong className={styles.jobInfo}>{jobName(job)}</strong>
          <span className={`tag ${styles.jobStatus} ${jobStatusColors[job.status] ?? ""}`}>{statuses[job.status]}</span>
          <button type="button" className="btn" disabled={reviewBusy}
            onClick={() => void open(job.id)}>{job.status === "staged" ? "Xem và duyệt" : "Chi tiết đề"}</button>
        </div>)}
      </section>}
      {detail.requestedSourceUrl && !detail.import && <p>URL nguồn · {detail.requestedSourceUrl}</p>}
      <PracticeSourceCredit source={detail.source} />
      {detail.replayOfJobId && <p>Phân tích lại từ job{" "}
        <button type="button" className="btn" disabled={reviewBusy} onClick={() => void open(detail.replayOfJobId!)}>Xem job gốc</button></p>}
      {detail.sourceSnapshot && <details><summary>Bản gốc đã lưu · {detail.sourceSnapshot.size} byte</summary>
        <code style={{ overflowWrap: "anywhere" }}>{detail.sourceSnapshot.objectKey}</code>
        {detail.import && <dl>
          <dt>Nguồn</dt><dd>{detail.import.sourceUrl}</dd>
          <dt>Phiên bản parser</dt><dd>{detail.import.parserVersion}</dd>
          <dt>Thời điểm nhập</dt><dd>{new Date(detail.import.importedAt).toLocaleString("vi-VN")}</dd>
        </dl>}
      </details>}
      {detail.import && <button type="button" className="btn" disabled={reviewBusy}
        onClick={() => void rerun(detail.id, "replay")}>Phân tích lại từ snapshot</button>}
      {detail.error && <p role="alert">{detail.error}</p>}
      {detail.canRetry && <button type="button" className="btn" disabled={reviewBusy}
        onClick={() => void rerun(detail.id, "retry")}>Thử lại job</button>}
      {detail.reviewedAt && <p>Quyết định lúc {new Date(detail.reviewedAt).toLocaleString("vi-VN")}</p>}
      {detail.rejectionReason && <p>Lý do từ chối · {detail.rejectionReason}</p>}
      {detail.publication && <p>Phiên bản {detail.publication.versionNumber} · <Link className="text-link" href="/app/practice?exam=toeic&part=5">Mở thư viện Part 5</Link></p>}
      {detail.draft?.schemaVersion === 1 && <Questions questions={detail.draft.questions} />}
      {detail.draft?.schemaVersion === 2 && <StagedDraft draft={detail.draft} jobId={detail.id} publicationItems={detail.publicationItems} />}
      {detail.status === "staged" && detail.draft && <div className="page-actions">
        <label className="field">Lý do từ chối<textarea maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <button type="button" className="btn btn-red" disabled={reviewBusy || !reason.trim()} onClick={() => void review("reject")}>Từ chối</button>
      </div>}
    </section>}
  </div>;
}
