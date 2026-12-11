import { startTransition, useOptimistic } from "react";

import type { Question } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";

import type { PendingAnswer } from "./attempt-drafts";
import { groupSelections } from "./ielts-choice-answers";
import { IeltsChoiceOptions } from "./IeltsChoiceOptions";
import controls from "./AttemptWorkspaceControls.module.css";
import styles from "./IeltsAttemptWorkspace.module.css";

export function IeltsMultiChoice({ questions, prompt, displayed, disabled, pending, flags, activate, mark, save, resolve }: {
  questions: Question[];
  prompt: string;
  displayed: Record<string, string>;
  disabled: boolean;
  pending: PendingAnswer[];
  flags: string[];
  activate: () => void;
  mark: (id: string) => void;
  save: (value: string, questionId: string) => Promise<void>;
  resolve: (questionId: string, keepLocal: boolean) => Promise<void>;
}) {
  const first = questions[0];
  const last = questions.at(-1)!;
  const size = first.choiceGroup!.size;
  const range = first === last ? String(first.order) : first.order + "–" + last.order;
  const title = "ielts-heading-" + first.id;
  const selectionStatus = title + "-selection";
  const [selected, setSelected] = useOptimistic(groupSelections(questions, displayed));
  const conflicts = pending.filter(item => item.conflict && questions.some(q => q.id === item.mutation.questionId));
  const conflict = conflicts[0]?.conflict;

  function toggle(optionId: string) {
    const next = selected.includes(optionId) ? selected.filter(id => id !== optionId) : [...selected, optionId];
    if (next.length > size) return;
    startTransition(async () => {
      setSelected(next);
      await save(JSON.stringify(next.toSorted()), first.id);
    });
  }

  async function resolveGroup(keepLocal: boolean) {
    if (conflicts.length === 1 && conflicts[0].mutation.questionId === first.id &&
        conflicts[0].mutation.answer.startsWith("[")) {
      await resolve(first.id, keepLocal);
      return;
    }
    // An older offline draft may still hold a mutation for an individual slot.
    const slots = [...selected];
    for (const item of conflicts) {
      const index = questions.findIndex(q => q.id === item.mutation.questionId);
      if (!item.mutation.answer.startsWith("[")) slots[index] = item.mutation.answer;
      await resolve(item.mutation.questionId, false);
    }
    if (keepLocal) await save(JSON.stringify([...new Set(slots.filter(Boolean))].sort()), first.id);
  }

  return <article className={styles.question} id={"ielts-question-" + first.id} tabIndex={-1}
    aria-labelledby={title} onFocusCapture={activate}>
    <div className={styles.questionHeader}>
      <h3 id={title}><span className={styles.questionIndex}>{range}.</span><span>{prompt}</span></h3>
      <div className={styles.groupBookmarks}>
        {questions.map(question => {
          const marked = flags.includes(question.id);
          const label = (marked ? "Remove bookmark for question " : "Bookmark question ") + question.order;
          return <button type="button" key={question.id} className={controls.flagButton} aria-pressed={marked}
            aria-label={label} title={label} onClick={() => mark(question.id)}>
            <Icon name="bookmark" />{question.order}
          </button>;
        })}
      </div>
    </div>
    <p className={styles.multiInstruction} id={selectionStatus} aria-live="polite">{selected.length}/{size} selected</p>
    <IeltsChoiceOptions question={first} selected={selected} disabled={disabled || Boolean(conflict)}
      labelledBy={title} describedBy={selectionStatus} limit={size} choose={toggle} />
    {conflict && <div className={styles.conflict} role="group" aria-label="Answer conflict">
      <p>Another tab saved a different answer.</p>
      <button type="button" className="btn btn-sm" onClick={() => void resolveGroup(false)}>Use saved answers</button>
      <button type="button" className="btn btn-red btn-sm" onClick={() => void resolveGroup(true)}>Keep draft</button>
    </div>}
  </article>;
}
