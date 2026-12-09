"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { updateLearnerProfile, updateLearningGoals } from "@/shared/api/generated/dailyEnglish";
import type { ErrorResponse, ExamType, LearningGoal } from "@/shared/api/generated/model";
import { routes } from "@/shared/lib/routes";
import styles from "./progress-editors.module.css";

const unavailable = "Chưa lưu được dữ liệu. Vui lòng thử lại.";
const loginAgain = `${routes.login}?returnTo=${encodeURIComponent(routes.progress)}`;
type Dismiss = { onClose: () => void };

function EditDialog({ title, busy, children, onClose }: Dismiss & { title: string; busy: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  return <dialog ref={ref} className={`modal ${styles.dialog}`} aria-labelledby={titleId} onCancel={event => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <header className="modal-head"><h2 id={titleId}>{title}</h2></header>
    {children}
  </dialog>;
}

function EditorActions({ onClose, busy, label }: Dismiss & { busy: boolean; label: string }) {
  return <div className="modal-actions">
    <button className="btn" type="button" onClick={onClose} disabled={busy}>Hủy</button>
    <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Đang lưu…" : label}</button>
  </div>;
}

export function ProfileEditor({ name, onSaved, onClose }: Dismiss & { name: string; onSaved: (name: string) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ErrorResponse>();
  const nameError = problem?.fieldErrors?.displayName?.[0];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = String(new FormData(event.currentTarget).get("displayName") ?? "").trim();
    setBusy(true);
    setProblem(undefined);
    try {
      const response = await updateLearnerProfile({ displayName }, { signal: AbortSignal.timeout(10000) });
      if (response.status === 200) onSaved(response.data.displayName);
      else if (response.status === 401) router.replace(loginAgain);
      else setProblem(response.data ?? { code: "unavailable", message: unavailable });
    } catch {
      setProblem({ code: "unavailable", message: unavailable });
    } finally { setBusy(false); }
  }

  return <EditDialog title="Chỉnh sửa hồ sơ" onClose={onClose} busy={busy}>
    <form onSubmit={save}>
      {problem && !nameError && <p className={styles.error} role="alert">{problem.message || unavailable}</p>}
      <label className="field">Tên hiển thị
        <input name="displayName" required maxLength={60} defaultValue={name} autoComplete="nickname"
          aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "profile-name-error" : undefined} />
      </label>
      {nameError && <p className={styles.error} id="profile-name-error" role="alert">{nameError}</p>}
      <EditorActions onClose={onClose} busy={busy} label="Lưu hồ sơ" />
    </form>
  </EditDialog>;
}

const exams = ["toeic", "ielts"] as const;

export function GoalsEditor({ goals, today, onClose, onSaved }: Dismiss & { goals: LearningGoal[]; today: string; onSaved: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ErrorResponse>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const edits: LearningGoal[] = [];
    const errors: Record<string, string[]> = {};
    for (const exam of exams) {
      const existing = goals.find(goal => goal.exam === exam);
      const target = String(fields.get(`${exam}.target`) ?? "");
      const deadline = String(fields.get(`${exam}.deadline`) ?? "");
      if (!target && !deadline && !existing) continue;
      if (!target) errors[`${exam}.target`] = ["Nhập mục tiêu cho kỳ thi này."];
      if (!deadline) errors[`${exam}.deadline`] = ["Chọn hạn mục tiêu."];
      if (existing?.target !== Number(target) || existing?.deadline !== deadline)
        edits.push({ exam, target: Number(target), deadline });
    }
    if (Object.keys(errors).length) {
      setProblem({ code: "invalid_fields", message: "Hãy kiểm tra thông tin cần lưu.", fieldErrors: errors });
      return;
    }
    if (!edits.length) { onClose(); return; }

    setBusy(true);
    setProblem(undefined);
    try {
      const response = await updateLearningGoals({ goals: edits }, { signal: AbortSignal.timeout(10000) });
      if (response.status === 200) onSaved();
      else if (response.status === 401) router.replace(loginAgain);
      else setProblem(response.data ?? { code: "unavailable", message: unavailable });
    } catch {
      setProblem({ code: "unavailable", message: unavailable });
    } finally { setBusy(false); }
  }

  return <EditDialog title="Điều chỉnh mục tiêu" onClose={onClose} busy={busy}>
    <form onSubmit={save}>
      {problem && <p className={styles.error} role="alert">{problem.message || unavailable}</p>}
      {exams.map(exam => <GoalFields key={exam} exam={exam} goal={goals.find(goal => goal.exam === exam)} today={today} errors={problem?.fieldErrors} />)}
      <EditorActions onClose={onClose} busy={busy} label="Lưu mục tiêu" />
    </form>
  </EditDialog>;
}

function GoalFields({ exam, goal, today, errors }: { exam: ExamType; goal?: LearningGoal; today: string; errors?: Record<string, string[]> }) {
  const toeic = exam === "toeic";
  const label = exam.toUpperCase();
  const target = `${exam}.target`;
  const deadline = `${exam}.deadline`;
  // Keep an existing past deadline in the form so the other goal can be edited independently.
  const earliest = goal && goal.deadline < today ? goal.deadline : today;
  return <fieldset className={styles.goalFields}>
    <legend className={`goal-label ${styles[exam]}`}>{label}</legend>
    <div className={styles.inputs}>
      <label className="field">{toeic ? "Điểm TOEIC" : "Band IELTS"}
        <input name={target} type="number" min={toeic ? 10 : .5} max={toeic ? 990 : 9} step={toeic ? 5 : .5}
          defaultValue={goal?.target} aria-invalid={Boolean(errors?.[target])}
          aria-describedby={errors?.[target] ? `${exam}-target-error` : undefined} />
        {errors?.[target] && <small className={styles.error} id={`${exam}-target-error`}>{errors[target][0]}</small>}
      </label>
      <label className="field">Hạn {label}
        <input name={deadline} type="date" min={earliest} defaultValue={goal?.deadline}
          aria-invalid={Boolean(errors?.[deadline])} aria-describedby={errors?.[deadline] ? `${exam}-deadline-error` : undefined} />
        {errors?.[deadline] && <small className={styles.error} id={`${exam}-deadline-error`}>{errors[deadline][0]}</small>}
      </label>
    </div>
  </fieldset>;
}
