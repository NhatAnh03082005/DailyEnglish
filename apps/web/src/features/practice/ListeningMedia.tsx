"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { getGetListeningMediaUrl, listListeningTranscripts } from "@/shared/api/generated/dailyEnglish";
import type { ListeningClip, ListeningTranscript } from "@/shared/api/generated/model";

export function ListeningPlayer({ attemptId, clip, review = false }: { attemptId: string; clip: ListeningClip; review?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  return <div className="listening-media">
    <section className="card audio-card" aria-label={review ? "Nghe lại đoạn audio" : "Đoạn nghe"}>
      <h3>{clip.title ?? (review ? "Nghe lại đoạn audio" : "Nghe audio để trả lời")}</h3>
      <audio key={retry} aria-label="Audio bài nghe" controls preload={review ? "none" : "metadata"} src={getGetListeningMediaUrl(attemptId, clip.id, "audio")}
        onError={() => setFailed(true)} />
      {!review && <p>Transcript mở sau khi nộp bài.</p>}
      {failed && <p role="alert">Chưa phát được audio.{" "}
        <button className="btn btn-sm" type="button" onClick={() => { setFailed(false); setRetry(retry + 1); }}>Tải lại audio</button>
      </p>}
    </section>
    {clip.hasImage && <Image unoptimized src={getGetListeningMediaUrl(attemptId, clip.id, "image")}
      alt="Ảnh của câu hỏi Part 1" width={1448} height={1086} />}
  </div>;
}

export function ListeningReview({ attemptId }: { attemptId: string }) {
  const [transcripts, setTranscripts] = useState<ListeningTranscript[]>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void listListeningTranscripts(attemptId, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    }).then(response => {
      if (controller.signal.aborted) return;
      if (response.status === 200) setTranscripts(response.data);
      else setError(true);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attemptId, retry]);

  return <section className="card card-pad listening-review">
    <h2>Audio và transcript</h2>
    {error ? <p role="alert">Chưa tải được transcript.{" "}
      <button type="button" className="btn" onClick={() => { setError(false); setRetry(retry + 1); }}>Tải lại</button>
    </p> : !transcripts ? <p role="status">Đang tải transcript…</p> :
      transcripts.map(item => <details key={item.clipId}>
        <summary>{item.title ? `Transcript · ${item.title}` : `Transcript · Câu ${item.questionOrders.join(", ")}`}</summary>
        <ListeningPlayer attemptId={attemptId} clip={{ id: item.clipId, hasImage: item.hasImage, title: item.title }} review />
        <div lang="en">{item.lines.map((line, index) => <p key={index}>{line}</p>)}</div>
      </details>)}
  </section>;
}
