"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getWritingAttempt, saveWritingDraft, submitWritingAttempt } from "@/shared/api/generated/dailyEnglish";
import type { WritingSnapshot } from "@/shared/api/generated/model";

type LocalDraft = { essay: string; revision: number };
const requestOptions = () => ({ signal: AbortSignal.timeout(10000) });

function readDraft(key: string): LocalDraft | undefined {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (draft && typeof draft.essay === "string" && Number.isInteger(draft.revision)) return draft;
  } catch { /* The server draft still works if browser storage is unavailable. */ }
}

function writeDraft(key: string, essay: string, server: WritingSnapshot) {
  try {
    if (server.submittedAt || essay === server.essay) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({ essay, revision: server.revision }));
  } catch { /* Server autosave remains available. */ }
}

export function useWritingAttempt(id: string, accountId: string) {
  const router = useRouter();
  const key = `dailyenglish:writing:${accountId}:${id}`;
  const login = useCallback(() => router.replace(`/login?returnTo=${encodeURIComponent(`/app/writing/${id}`)}`), [id, router]);
  const [snapshot, setSnapshot] = useState<WritingSnapshot>();
  const [essay, setEssay] = useState("");
  const [status, setStatus] = useState("Đang tải bài viết…");
  const [conflict, setConflict] = useState<WritingSnapshot>();
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const latest = useRef("");
  const server = useRef<WritingSnapshot>(undefined);
  const locked = useRef(false);
  const submittingNow = useRef(false);

  const accept = useCallback((remote: WritingSnapshot, text: string) => {
    const next = remote.submittedAt ? remote.essay : text;
    latest.current = next;
    server.current = remote;
    setEssay(next);
    setSnapshot(remote);
    writeDraft(key, next, remote);
  }, [key]);

  useEffect(() => {
    const controller = new AbortController();
    void getWritingAttempt(id, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) })
      .then(response => {
        if (controller.signal.aborted) return;
        if (response.status === 401) { login(); return; }
        if (response.status !== 200) {
          setStatus(response.status === 404 ? "Không tìm thấy bài viết." : "Chưa tải được bài viết.");
          return;
        }
        const remote = response.data;
        const local = remote.submittedAt ? undefined : readDraft(key);
        if (local && local.essay !== remote.essay && local.revision !== remote.revision) {
          server.current = { ...remote, revision: local.revision };
          latest.current = local.essay;
          setSnapshot(remote);
          setEssay(local.essay);
          setConflict(remote);
          setStatus("Có hai phiên bản bài viết.");
        } else {
          accept(remote, local?.essay ?? remote.essay);
          setStatus(local && local.essay !== remote.essay ? "Đã khôi phục bản nháp trong tab này." : "Đã tải bài viết.");
        }
      }).catch(() => { if (!controller.signal.aborted) setStatus("Chưa tải được bài viết."); });
    return () => controller.abort();
  }, [id, key, login, accept, retry]);

  const save = useCallback(async () => {
    const remote = server.current;
    if (!remote || remote.submittedAt || locked.current || conflict) return false;
    const text = latest.current;
    if (text === remote.essay) { setStatus("Đã lưu trên máy chủ."); return true; }
    locked.current = true;
    setSaving(true);
    setStatus("Đang lưu bài viết…");
    try {
      const response = await saveWritingDraft(id, { essay: text, revision: remote.revision }, requestOptions());
      if (response.status === 401) { login(); return false; }
      if (response.status === 409) {
        if (response.data.current.submittedAt) accept(response.data.current, response.data.current.essay);
        else { setConflict(response.data.current); setStatus("Có hai phiên bản bài viết."); }
        return false;
      }
      if (response.status !== 200) throw Error("draft");
      accept(response.data, latest.current === text ? response.data.essay : latest.current);
      setStatus(latest.current === response.data.essay ? "Đã lưu trên máy chủ." : "Có thay đổi đang chờ lưu.");
      return latest.current === response.data.essay;
    } catch {
      setStatus("Chưa đồng bộ lên máy chủ. Hãy thử lưu lại.");
      return false;
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }, [id, accept, conflict, login]);

  useEffect(() => {
    if (!snapshot || snapshot.submittedAt || conflict || submitting || essay === snapshot.essay) return;
    const timer = setTimeout(() => void save(), 700);
    const online = () => void save();
    window.addEventListener("online", online);
    return () => { clearTimeout(timer); window.removeEventListener("online", online); };
  }, [essay, snapshot, conflict, submitting, save]);

  function edit(text: string) {
    if (!server.current || submittingNow.current) return;
    latest.current = text;
    setEssay(text);
    setStatus(conflict ? "Có hai phiên bản bài viết." : "Có thay đổi đang chờ lưu.");
    writeDraft(key, text, server.current);
  }

  function resolve(useLocal: boolean) {
    if (!conflict) return;
    accept(conflict, useLocal ? latest.current : conflict.essay);
    setConflict(undefined);
    setStatus(useLocal ? "Đang chuẩn bị lưu bản trong trình duyệt." : "Đã mở bản trên máy chủ.");
  }

  async function submit() {
    if (submittingNow.current || conflict) return;
    submittingNow.current = true;
    setSubmitting(true);
    try {
      if (!(await save()) || !server.current) return;
      const response = await submitWritingAttempt(id, { revision: server.current.revision }, requestOptions());
      if (response.status === 200) accept(response.data, response.data.essay);
      else if (response.status === 401) login();
      else if (response.status === 409) {
        setConflict(response.data.current);
        setStatus("Có hai phiên bản bài viết.");
      } else setStatus("Chưa nộp được bài. Kiểm tra bài viết rồi thử lại.");
    } catch {
      setStatus("Chưa xác nhận được kết quả nộp. Bạn có thể thử nộp lại.");
    } finally {
      submittingNow.current = false;
      setSubmitting(false);
    }
  }

  return { snapshot, essay, status, conflict, saving, submitting, edit, save, resolve, submit, reload: () => setRetry(retry + 1) };
}
