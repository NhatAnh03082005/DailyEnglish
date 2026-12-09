"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { listWritingPrompts, startWritingAttempt } from "@/shared/api/generated/dailyEnglish";
import type { WritingPromptSummary } from "@/shared/api/generated/model";
import { routes } from "@/shared/lib/routes";

export function WritingCatalog({ track, task }: { track: "academic" | "general"; task?: 1 | 2 }) {
  const router = useRouter();
  const [tests, setTests] = useState<WritingPromptSummary[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const current = `${routes.writing}&track=${track}${task ? `&task=${task}` : ""}`;

  useEffect(() => {
    const controller = new AbortController();
    void listWritingPrompts({ track, task }, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) })
      .then(response => {
        if (controller.signal.aborted) return;
        if (response.status === 200) setTests(response.data);
        else if (response.status === 401) router.replace(`/login?returnTo=${encodeURIComponent(current)}`);
        else setError("Chưa tải được thư viện Writing.");
      }).catch(() => { if (!controller.signal.aborted) setError("Chưa tải được thư viện Writing."); });
    return () => controller.abort();
  }, [track, task, retry, router, current]);

  async function start(promptId: string) {
    setBusy(true);
    setError("");
    try {
      const response = await startWritingAttempt({ promptId }, { signal: AbortSignal.timeout(10000) });
      if (response.status === 201) router.push(`/app/writing/${response.data.id}`);
      else if (response.status === 401) router.replace(`/login?returnTo=${encodeURIComponent(current)}`);
      else setError("Chưa mở được đề. Hãy thử lại.");
    } catch {
      setError("Chưa mở được đề. Hãy thử lại.");
    } finally { setBusy(false); }
  }

  return <div className="writing-page">
    <header className="page-head"><div><p className="eyebrow">IELTS</p><h1>Luyện Writing</h1></div>
      <nav className="page-actions" aria-label="Kỹ năng IELTS">
        <Link className="btn" href="/app/practice?exam=ielts&skill=listening">Listening</Link>
        <Link className="btn" href="/app/practice?exam=ielts&skill=reading&track=academic">Reading</Link>
        <Link className="btn btn-red" href={current} aria-current="page">Writing</Link>
      </nav>
    </header>
    <nav className="page-actions writing-options" aria-label="Loại đề">
      {(["academic", "general"] as const).map(type => <Link key={type} className={`btn ${type === track ? "btn-red" : ""}`}
        aria-current={type === track} href={`${routes.writing}&track=${type}${task ? `&task=${task}` : ""}`}>
        {type === "academic" ? "Academic" : "General Training"}
      </Link>)}
    </nav>
    <nav className="page-actions writing-options" aria-label="Task">
      {([undefined, 1, 2] as const).map(item => <Link key={item ?? 0} className={`btn ${item === task ? "btn-red" : ""}`}
        aria-current={item === task} href={`${routes.writing}&track=${track}${item ? `&task=${item}` : ""}`}>
        {item ? `Task ${item}` : "Tất cả"}
      </Link>)}
    </nav>
    {error && <p role="alert">{error} {!tests && <button className="btn" type="button" onClick={() => {
      setError(""); setRetry(retry + 1);
    }}>Tải lại</button>}</p>}
    {!tests && !error && <p role="status">Đang tải đề Writing…</p>}
    {tests?.length === 0 && <p>Chưa có đề phù hợp.</p>}
    <div className="grid grid-2">
      {tests?.map(test => <article className="card card-pad" key={test.id}>
        <p className="eyebrow">Task {test.task}</p><h2>{test.title}</h2>
        <p>Tối thiểu {test.minimumWords} từ · Gợi ý {test.suggestedMinutes} phút</p>
        <div className="page-actions">
          {test.activeAttemptId ? <Link className="btn btn-red" href={`/app/writing/${test.activeAttemptId}`}>Tiếp tục viết</Link>
            : <button className="btn btn-red" type="button" disabled={busy} onClick={() => void start(test.id)}>
              {test.latestAttemptId ? "Viết lại" : "Chọn đề"}</button>}
          {test.latestAttemptId && <Link className="btn" href={`/app/writing/${test.latestAttemptId}`}>Xem kết quả gần nhất</Link>}
        </div>
      </article>)}
    </div>
  </div>;
}
