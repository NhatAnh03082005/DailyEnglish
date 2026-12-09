"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getAttemptResult, getAttemptSnapshot, saveAnswer, submitAttempt } from "@/shared/api/generated/dailyEnglish";
import type { AttemptSnapshot, SaveAnswerRequest } from "@/shared/api/generated/model";
import { attemptDraft, type AttemptDraft } from "./attempt-drafts";
import { practiceAttemptHref, practiceScreen, type AttemptScreen } from "./attempt-links";

type RunnerState = {
  snapshot?: AttemptSnapshot;
  draft: AttemptDraft;
  saved: Record<string, string>;
  status: string;
  remaining: number | null;
  storageReady: boolean;
};

type Runner = {
  answer: (questionId: string, answer: SaveAnswerRequest["answer"]) => Promise<void>;
  resolve: (questionId: string, keepLocal: boolean) => Promise<void>;
  submit: () => Promise<void>;
  retry: () => Promise<void>;
};

const empty: RunnerState = { draft: { pending: [] }, saved: {}, status: "Đang tải bài…", remaining: null, storageReady: false };
const network = () => ({ signal: AbortSignal.timeout(10_000) });

export function usePracticeAttempt(attemptId: string, accountId: string, screen: AttemptScreen) {
  const router = useRouter();
  const [state, setState] = useState<RunnerState>(empty);
  const [runner, setRunner] = useState<Runner>();

  useEffect(() => {
    const key = `${accountId}:${attemptId}`;
    let active = true;
    let running = false;
    let current = { ...empty };
    const questionRevisions: Record<string, number> = {};
    let offset = 0;

    const publish = (next: Partial<RunnerState>) => {
      current = { ...current, ...next };
      if (active) setState(current);
    };
    const login = () => router.replace(`/login?returnTo=${encodeURIComponent(practiceAttemptHref(attemptId, screen))}`);
    const results = async () => {
      if (current.storageReady) {
        await attemptDraft(key, draft => { draft.pending = []; delete draft.submitKey; }).catch(() => {});
      }
      if (active) router.replace(practiceAttemptHref(attemptId, "results"));
    };

    function updateTime() {
      const deadline = current.snapshot?.expiresAt;
      const remaining = deadline ? Math.max(0, Math.ceil((Date.parse(deadline) - (Date.now() + offset)) / 1000)) : null;
      if (remaining !== current.remaining) publish({ remaining });
      return remaining;
    }

    async function load() {
      try {
        const response = await getAttemptSnapshot(attemptId, network());
        if (response.status === 401) { login(); return false; }
        if (response.status === 404) { publish({ status: "Không tìm thấy bài làm." }); return false; }
        if (response.status !== 200) throw Error("snapshot");
        if (response.data.status === "submitted") { await results(); return false; }
        const snapshot = response.data;
        const expected = practiceScreen(snapshot.test);
        if (active && screen !== expected) {
          router.replace(practiceAttemptHref(attemptId, expected));
          return false;
        }
        offset = Date.parse(snapshot.serverNow) - Date.now();
        questionRevisionsReset(snapshot, questionRevisions);
        publish({ snapshot, saved: Object.fromEntries(snapshot.answers.map(x => [x.questionId, x.answer])) });
        updateTime();
        return true;
      } catch {
        publish({ status: "Chưa tải được bài. Kiểm tra kết nối rồi thử lại." });
        return false;
      }
    }

    async function synchronize() {
      if (!active || running || !current.storageReady) return;
      running = true;
      try {
        if (!current.snapshot && !(await load())) return;
        if (!navigator.onLine) { publish({ status: "Mất kết nối · bản nháp lưu trên máy" }); return; }
        const work = async () => {
          let draft = await attemptDraft(key);
          publish({ draft });
          if (updateTime() === 0 && !(await load())) return;
          if (draft.pending.some(entry => !entry.conflict && !entry.after)) publish({ status: "Đang đồng bộ…" });
          for (let entry = draft.pending.find(item => !item.conflict && !item.after);
            entry && active;
            entry = draft.pending.find(item => !item.conflict && !item.after)) {
            const sent = entry.mutation;
            const response = await saveAnswer(attemptId, sent, network());
            if (response.status === 401) { login(); return; }
            if (response.status === 409 && (response.data.code === "attempt_locked" || response.data.code === "attempt_expired")) {
              await results();
              return;
            }
            if (response.status === 409 && response.data.code === "answer_conflict") {
              const conflict = response.data;
              draft = await attemptDraft(key, stored => {
                const pending = stored.pending.find(item => item.mutation.clientMutationId === sent.clientMutationId);
                if (pending) pending.conflict = conflict;
              });
              if (conflict.serverAnswer) publish({ saved: { ...current.saved, [sent.questionId]: conflict.serverAnswer.answer } });
              publish({ draft });
              continue;
            }
            if (response.status !== 200) throw Error("answer");
            const revision = response.data.serverRevision;
            const hasNewerSnapshot = revision < (questionRevisions[sent.questionId] ?? 0);
            questionRevisions[sent.questionId] = Math.max(questionRevisions[sent.questionId] ?? 0, revision);
            draft = await attemptDraft(key, stored => {
              stored.pending = stored.pending.filter(item => item.mutation.clientMutationId !== sent.clientMutationId);
              for (const next of stored.pending.filter(item => item.after === sent.clientMutationId)) {
                delete next.after;
                next.mutation.baseRevision = revision;
              }
            });
            publish({ draft, saved: hasNewerSnapshot ? current.saved : { ...current.saved, [sent.questionId]: sent.answer } });
          }
          if (draft.pending.length) { publish({ status: "Cần xử lý xung đột đáp án" }); return; }
          if (!draft.submitKey) { publish({ status: "Đã lưu" }); return; }
          publish({ status: "Đang xác minh kết quả nộp bài…" });
          const result = await getAttemptResult(attemptId, network());
          if (result.status === 200) { await results(); return; }
          if (result.status === 401) { login(); return; }
          if (Number(result.status) !== 409) throw Error("result");
          const response = await submitAttempt(attemptId, {
            ...network(), headers: { "Idempotency-Key": draft.submitKey },
          });
          if (response.status === 200) { await results(); return; }
          if (response.status === 401) { login(); return; }
          throw Error("submit");
        };
        if (navigator.locks) await navigator.locks.request(`dailyenglish:${key}`, { ifAvailable: true }, lock => lock && work());
        else await work();
      } catch {
        publish({ status: current.draft.submitKey ? "Đang xác minh kết quả nộp bài · sẽ thử lại" : "Chưa đồng bộ · bản nháp vẫn lưu trên máy" });
      } finally { running = false; }
    }

    async function update(change: (draft: AttemptDraft) => void) {
      if (!current.storageReady) return;
      try {
        publish({ draft: await attemptDraft(key, change) });
        void synchronize();
      } catch {
        publish({ status: "Không ghi được bản nháp. Hãy thử lại." });
      }
    }

    const commands: Runner = {
      answer: async (questionId, answer) => {
        const predecessor = current.draft.pending.findLast(item => item.mutation.questionId === questionId);
        await update(draft => {
          if (draft.submitKey) return;
          const after = draft.pending.some(item => item.mutation.clientMutationId === predecessor?.mutation.clientMutationId)
            ? predecessor?.mutation.clientMutationId : undefined;
          draft.pending.push({ after, mutation: {
            clientMutationId: crypto.randomUUID(), questionId, answer, baseRevision: questionRevisions[questionId] ?? 0,
          } });
        });
      },
      resolve: async (questionId, keepLocal) => {
        await update(draft => {
          const conflict = draft.pending.find(item => item.mutation.questionId === questionId && item.conflict)?.conflict;
          const latest = draft.pending.findLast(item => item.mutation.questionId === questionId);
          if (!conflict || !latest) return;
          draft.pending = draft.pending.filter(item => item.mutation.questionId !== questionId);
          questionRevisions[questionId] = conflict.serverRevision;
          if (keepLocal) draft.pending.push({ mutation: { ...latest.mutation,
            clientMutationId: crypto.randomUUID(), baseRevision: conflict.serverRevision,
          } });
        });
      },
      submit: async () => {
        await update(draft => { if (draft.pending.length === 0) draft.submitKey ??= crypto.randomUUID(); });
      },
      retry: async () => current.storageReady ? synchronize() : start(),
    };

    async function start() {
      try {
        const draft = await attemptDraft(key);
        if (!active) return;
        setRunner(commands);
        publish({ draft, storageReady: true });
        await synchronize();
      } catch {
        if (!active) return;
        setRunner(commands);
        await load();
        publish({ status: "Trình duyệt không mở được bộ lưu bản nháp." });
      }
    }

    void start();
    let ticks = 0;
    const timer = window.setInterval(() => {
      const expired = updateTime() === 0;
      if (++ticks % 3 === 0 || expired) void synchronize();
    }, 1000);
    window.addEventListener("online", synchronize);
    window.addEventListener("offline", synchronize);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("online", synchronize);
      window.removeEventListener("offline", synchronize);
    };
  }, [accountId, attemptId, router, screen]);

  return { state, runner };
}

function questionRevisionsReset(snapshot: AttemptSnapshot, revisions: Record<string, number>) {
  for (const question of snapshot.questions) revisions[question.id] = snapshot.revision;
}
