"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { getGetListeningMediaUrl, listListeningTranscripts } from "@/shared/api/generated/dailyEnglish";
import type { ListeningClip, ListeningTranscript } from "@/shared/api/generated/model";

export function ListeningPlayer({ attemptId, clip, review = false, deferAudio = false, compact = false, showImage = true, english = false }: {
  attemptId: string; clip: ListeningClip; review?: boolean; deferAudio?: boolean; compact?: boolean; showImage?: boolean; english?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const stopAudioOnDetach = useCallback((element: HTMLAudioElement | null) => {
    if (element) return () => element.pause();
  }, []);

  const controls = <>
    <audio key={retry} ref={stopAudioOnDetach} lang={english ? "en" : undefined}
      aria-label={english ? "Listening audio" : (compact ? clip.title ?? "Audio bài nghe" : "Audio bài nghe")}
      controls preload={review || deferAudio ? "none" : "metadata"} src={getGetListeningMediaUrl(attemptId, clip.id, "audio")}
      onError={() => setFailed(true)} />
    {failed && <p role="alert">{english ? "Could not play audio." : "Chưa phát được audio."}{" "}
      <button className="btn btn-sm" type="button" onClick={() => { setFailed(false); setRetry(retry + 1); }}>
        {english ? "Retry audio" : "Tải lại audio"}
      </button>
    </p>}
  </>;

  return <div className={`listening-media${compact ? " listening-media--compact" : ""}`}>
    {compact ? controls : <section className="card audio-card" aria-label={review ? "Nghe lại đoạn audio" : "Đoạn nghe"}>
      <h3>{clip.title ?? (review ? "Nghe lại đoạn audio" : "Nghe audio để trả lời")}</h3>
      {controls}
      {!review && <p>Transcript mở sau khi nộp bài.</p>}
    </section>}
    {showImage && clip.hasImage && <ListeningQuestionImage attemptId={attemptId} clipId={clip.id}
      alt={english ? "Listening image" : undefined} />}
  </div>;
}

export function ListeningQuestionImage({ attemptId, clipId, alt = "Ảnh của câu hỏi Listening" }: {
  attemptId: string; clipId: string; alt?: string;
}) {
  return <Image unoptimized src={getGetListeningMediaUrl(attemptId, clipId, "image")}
    alt={alt} width={1448} height={1086} />;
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
        <summary>
          {item.title ? `Transcript · ${item.title}` : `Transcript · Câu ${item.questionOrders.join(", ")}`}
          {item.isAutomatic && " · Tạo tự động từ audio"}
        </summary>
        <ListeningPlayer attemptId={attemptId} clip={{ id: item.clipId, hasImage: item.hasImage, title: item.title }} review />
        {item.lines.length === 0 && <p>Nguồn chưa có transcript cho đoạn nghe này.</p>}
        <div lang="en">{item.lines.map((line, index) => <p key={index}>{line}</p>)}</div>
      </details>)}
  </section>;
}
