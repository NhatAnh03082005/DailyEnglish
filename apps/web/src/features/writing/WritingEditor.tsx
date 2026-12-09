"use client";

import Link from "next/link";
import { useState } from "react";
import { routes } from "@/shared/lib/routes";
import type { WritingTaskDetail } from "@/shared/api/generated/model";
import { useWritingAttempt } from "./use-writing-attempt";

function TaskPrompt({ prompt }: { prompt: WritingTaskDetail }) {
  return <section className="card card-pad writing-prompt" aria-label="Đề bài">
    <h2>Đề bài</h2>
    <div lang="en">
      <p>{prompt.scenario}</p>
      <ul>{prompt.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ul>
      {prompt.table && <div className="writing-table-scroll"><table>
        <caption>{prompt.table.caption}</caption>
        <thead><tr>{prompt.table.columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
        <tbody>{prompt.table.rows.map(([label, ...values]) => <tr key={label}>
          <th scope="row">{label}</th>{values.map((value, index) => <td key={index}>{value}</td>)}
        </tr>)}</tbody>
      </table></div>}
    </div>
    <p>Tối thiểu {prompt.minimumWords} từ · Gợi ý {prompt.suggestedMinutes} phút</p>
  </section>;
}

export function WritingEditor({ attemptId, accountId }: { attemptId: string; accountId: string }) {
  const writer = useWritingAttempt(attemptId, accountId);
  const [confirm, setConfirm] = useState(false);
  const { snapshot, essay, status, conflict, saving, submitting } = writer;
  if (!snapshot) return <section className="card card-pad">
    <p role="status">{status}</p>
    <div className="page-actions"><button type="button" className="btn" onClick={writer.reload}>Tải lại</button>
      <Link className="btn" href={routes.writing}>Về thư viện Writing</Link></div>
  </section>;

  const { prompt, feedback } = snapshot;
  const library = `${routes.writing}&track=${prompt.track}&task=${prompt.task}`;
  const words = essay.match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

  return <div className="writing-page">
    <header className="page-head">
      <div><p className="eyebrow">IELTS {prompt.track === "academic" ? "Academic" : "General Training"} · Writing Task {prompt.task}</p>
        <h1>{feedback ? "Kết quả bài viết" : prompt.title}</h1></div>
      <Link className="btn" href={library}>Về thư viện Writing</Link>
    </header>
    {feedback ? <>
      <section className="card card-pad writing-result">
        <h2>{prompt.title}</h2>
        <p><strong>Band Task {prompt.task} ước tính {feedback.estimatedBand.toFixed(1)}</strong></p>
        <p>{feedback.wordCount} từ · Yêu cầu tối thiểu {prompt.minimumWords} từ</p>
        <p>Nhận xét tự động dựa trên các dấu hiệu đo được trong bài viết. Band này dùng để tham khảo khi luyện từng task.</p>
      </section>
      <section className="grid grid-2 writing-feedback" aria-label="Nhận xét theo tiêu chí">
        {feedback.criteria.map(criterion => <article className="card card-pad" key={criterion.name}>
          <h2>{criterion.name}</h2>
          <p><strong>Ước tính {criterion.estimate.toFixed(1)}</strong></p>
          <p>{criterion.observation}</p><p>{criterion.nextStep}</p>
        </article>)}
      </section>
      <details className="card card-pad writing-submission">
        <summary>Xem đề và bài đã nộp</summary>
        <div className="writing-workspace"><TaskPrompt prompt={prompt} />
          <div><h2>Bài đã nộp</h2><p className="writing-submitted-text" lang="en">{snapshot.essay}</p></div></div>
      </details>
    </> : <div className="writing-workspace">
      <TaskPrompt prompt={prompt} />
      <section className="card card-pad writing-draft">
        <label htmlFor="writing-essay"><strong>Bài viết của bạn</strong></label>
        <textarea id="writing-essay" lang="en" value={essay} maxLength={16000}
          disabled={submitting} onChange={event => writer.edit(event.target.value)}
          aria-describedby="writing-word-count writing-status" />
        <div className="writing-status">
          <span id="writing-word-count">{words} từ · Tối thiểu {prompt.minimumWords} từ</span>
          <span id="writing-status" role="status">{status}</span>
        </div>
        {conflict && <section className="writing-conflict" aria-label="Hai phiên bản bài viết">
          <h2>Chọn phiên bản để tiếp tục</h2>
          <p>Bài viết ở trên là bản trong tab này. Bản mới trên máy chủ hiển thị bên dưới.</p>
          <textarea aria-label="Bản trên máy chủ" readOnly value={conflict.essay} />
          <div className="page-actions"><button className="btn" type="button" onClick={() => writer.resolve(false)}>Mở bản máy chủ</button>
            <button className="btn btn-red" type="button" onClick={() => writer.resolve(true)}>Giữ bản trong tab này</button></div>
        </section>}
        <div className="page-actions">
          <button className="btn" type="button" disabled={submitting || saving || Boolean(conflict)} onClick={() => void writer.save()}>Lưu bản nháp</button>
          <button className="btn btn-red" type="button" disabled={!words || saving || submitting || Boolean(conflict)}
            onClick={() => setConfirm(true)}>{submitting ? "Đang nộp…" : "Nộp bài"}</button>
        </div>
      </section>
    </div>}
    {confirm && !feedback && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="writing-confirm">
      <h2 id="writing-confirm">Nộp bài viết?</h2>
      <p>{words < prompt.minimumWords ? `Bài có ${words} từ. Đề yêu cầu tối thiểu ${prompt.minimumWords} từ.`
        : `Bài có ${words} từ. Phiên bản hiện tại sẽ được lưu để chấm.`}</p>
      <div className="modal-actions">
        <button className="btn" type="button" onClick={() => setConfirm(false)}>Tiếp tục viết</button>
        <button className="btn btn-red" type="button" disabled={saving || submitting || Boolean(conflict)}
          onClick={() => { setConfirm(false); void writer.submit(); }}>Nộp và chấm bài</button>
      </div>
    </section></div>}
  </div>;
}
