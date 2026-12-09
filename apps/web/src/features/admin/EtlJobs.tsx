"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { PracticeSourceCredit } from "@/features/practice/PracticeSourceCredit";
import type { PracticeSource } from "@/shared/api/generated/model";

const endpoint = "/api/backend/admin/etl/jobs";
const statuses = { queued: "Đang chờ", running: "Đang xử lý", staged: "Chờ duyệt", failed: "Thất bại",
  approved: "Đã duyệt", rejected: "Đã từ chối", published: "Đã xuất bản" };
const connectorSources = [
  { name: "Study4", code: "study4" },
  { name: "DOL Tự Học", code: "dol" },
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
connectorNames.set(revisedStudy4, "Study4 · Collection · Bản sửa Listening");
type Job = { id: string; fixture: string; status: keyof typeof statuses; attempts: number; createdAt: string; error?: string };
type StoredObject = { sha256: string; objectKey: string; size: number };
type Question = { prompt: string; options?: string[]; correctIndex?: number; explanation: string;
  type?: string; acceptedAnswers?: string[]; maxWords?: number };
type DraftV1 = { schemaVersion: 1; title: string; questions: Question[] };
type DraftV2 = { schemaVersion: 2; kind: "test" | "collection"; title: string;
  assets: (StoredObject & { id: string; contentType: string })[];
  tests: { sourceTestId: string; title: string; exam: string; skill: string; track?: string;
    sections: { number: number; title: string; groups: { id: string; title: string; passage?: string[];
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
  publication?: { versionNumber: number; publishedAt: string };
  publicationItems?: PublicationItem[];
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
      {test.sections.map(section => <section key={section.number}>
        <h3>{section.title}</h3>
        {section.groups.map(group => <div key={group.id}>
          <h4>{group.title}</h4>
          {group.passage?.map((document, index) => <p key={index}>{document}</p>)}
          {group.listening && <details>
            <summary>Media và transcript</summary>
            <MediaPreview key={jobId} jobId={jobId} audioId={group.listening.audioId} imageId={group.listening.imageId} title={group.title} />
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
  const [fixture, setFixture] = useState("office-sentences");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reason, setReason] = useState("");
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(endpoint, { cache: "no-store", signal });
      if (!response.ok) throw Error("list");
      setJobs(await response.json());
      setError("");
    } catch {
      if (!signal?.aborted) setError("Không tải được danh sách job. Kiểm tra phiên đăng nhập và kết nối.");
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const initial = window.setTimeout(() => void refresh(controller.signal), 0);
    const timer = window.setInterval(() => void refresh(controller.signal), 2500);
    return () => { controller.abort(); window.clearTimeout(initial); window.clearInterval(timer); };
  }, [refresh]);

  async function create() {
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fixture }) });
      if (!response.ok) throw Error("create");
      await refresh();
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

  const pendingId = detail?.status === "queued" || detail?.status === "running" ? detail.id : undefined;
  const currentStatus = jobs?.find(job => job.id === pendingId)?.status;
  useEffect(() => {
    if (!pendingId || !currentStatus || currentStatus === "queued" || currentStatus === "running") return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => void open(pendingId, false, controller.signal), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [pendingId, currentStatus, open]);

  async function review(action: "approve" | "reject" | "publish") {
    if (!detail) return;
    setReviewBusy(true);
    setReviewError("");
    try {
      const response = await fetch(`${endpoint}/${detail.id}/${action}`, {
        method: "POST", signal: AbortSignal.timeout(action === "publish" ? 65000 : 12000),
        ...(action === "reject" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) } : {}),
      });
      if (response.status === 409) {
        const issue: { message?: string } = await response.json();
        await open(detail.id, false);
        setReviewError(issue.message ?? "Trạng thái job đã thay đổi. Hãy kiểm tra lại bản nháp.");
        return;
      }
      if (!response.ok) throw Error("review");
      await Promise.all([open(detail.id), refresh()]);
    } catch {
      setReviewError("Chưa xác nhận được thao tác. Hãy thử lại hoặc mở lại chi tiết job.");
    } finally { setReviewBusy(false); }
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

  return <main className="page"><div className="page-inner">
    <header className="etl-hero"><div><span className="soft-label">ADMIN · ETL</span>
      <h1>Điều phối dữ liệu đề thi</h1><p>Nhập đề đơn và bộ đề TOEIC, IELTS vào staging để kiểm tra nội dung.</p></div>
      <div className="page-actions"><Link className="btn" href="/admin/etl/word-sets">Quản lý bộ từ</Link>
        <Link className="btn" href="/">Về trang chủ</Link></div></header>
    <section className="card etl-launch-card"><h2>Tạo ETL job</h2>
      <div className="page-actions">
        <label className="field">Nguồn dữ liệu<select value={fixture} onChange={event => setFixture(event.target.value)}>
          <option value="wikibooks-b2-prepositions">Wikibooks · Giới từ tiếng Anh</option>
          <option value="office-sentences">Office Sentences</option>
          <option value="office-sentences-revised">Office Sentences · Bản sửa</option>
          <option value="practice-single-v2">Đề đơn mẫu · TOEIC Part 6</option>
          <option value="practice-collection-v2">Collection mẫu · TOEIC và IELTS</option>
          <option value="invalid-sentences">Fixture có lỗi</option>
          {connectorSources.map(({ name, code }) => <optgroup key={code} label={name}>
            {connectorOptions(code).map(({ key, label }) => <option key={key} value={key}>{name} · {label}</option>)}
            {code === "study4" && <option value={revisedStudy4}>{connectorNames.get(revisedStudy4)}</option>}
          </optgroup>)}
        </select></label>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void create()}>
          {fixture === "wikibooks-b2-prepositions" ? "Nhập từ Wikibooks" :
            fixture.includes("-import-") ? "Nhập gói dữ liệu" : "Chạy import mẫu"}
        </button>
      </div>
    </section>
    {error && <p role="alert">{error}</p>}
    {reviewError && <p role="alert">{reviewError}</p>}
    <section className="card card-pad"><h2>Lịch sử job</h2>
      {!jobs && <p role="status">Đang tải…</p>}
      {jobs?.length === 0 && <p>Chưa có job nào.</p>}
      {jobs?.map(job => <div key={job.id} className="history-row">
        <div><strong>{connectorNames.get(job.fixture) ?? job.fixture}</strong>
          <p>{new Date(job.createdAt).toLocaleString("vi-VN")} · {job.attempts} lần xử lý</p></div>
        <span>{statuses[job.status]}</span>
        <button type="button" className="btn" disabled={reviewBusy} onClick={() => void open(job.id)}>Chi tiết</button>
      </div>)}
    </section>
    {detail && <section className="card card-pad" aria-label="Chi tiết ETL">
      <div className="section-title"><h2>{detail.draft?.title ?? "Chi tiết job"}</h2>
        <button type="button" className="btn" disabled={reviewBusy} onClick={() => setDetail(undefined)}>Đóng chi tiết</button></div>
      <p>{statuses[detail.status]} · {detail.attempts} lần xử lý</p>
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
        <button type="button" className="btn btn-primary" disabled={reviewBusy} onClick={() => void review("approve")}>Duyệt bản nháp</button>
        <label className="field">Lý do từ chối<textarea maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <button type="button" className="btn btn-red" disabled={reviewBusy || !reason.trim()} onClick={() => void review("reject")}>Từ chối</button>
      </div>}
      {detail.status === "approved" && <button type="button" className="btn btn-primary" disabled={reviewBusy}
        onClick={() => void review("publish")}>Xuất bản đề</button>}
    </section>}
  </div></main>;
}
