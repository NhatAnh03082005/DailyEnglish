import type { Question } from "@/shared/api/generated/model";
import styles from "./IeltsAttemptWorkspace.module.css";

export function IeltsChoiceOptions({ question, selected, disabled, labelledBy, describedBy, limit, choose }: {
  question: Question;
  selected: string[];
  disabled: boolean;
  labelledBy: string;
  describedBy?: string;
  limit?: number;
  choose: (optionId: string) => void;
}) {
  const multiple = limit !== undefined;
  return <div className={styles.choiceOptions} role={multiple ? "group" : "radiogroup"}
    aria-labelledby={labelledBy} aria-describedby={describedBy}>
    {question.options.map(option => {
      const checked = selected.includes(option.id);
      return <label key={option.id}>
        <input type={multiple ? "checkbox" : "radio"} name={question.id} value={option.id} checked={checked}
          onChange={() => choose(option.id)} disabled={disabled || (multiple && !checked && selected.length >= limit)} />
        <span><strong>{option.label}.</strong> {option.text}</span>
      </label>;
    })}
  </div>;
}
