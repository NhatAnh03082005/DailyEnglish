import type { Question } from "@/shared/api/generated/model";

import { toeicAnswerLabel } from "./toeic-answers";
import styles from "./ToeicPartWorkspace.module.css";

export function AttemptAnswers({ options, selected, disabled, onSelect, name, labelledBy }: {
  options: Question["options"];
  selected?: string;
  disabled: boolean;
  onSelect: (optionId: string) => void;
  name: string;
  labelledBy: string;
}) {
  return <div className={styles.answerOptions} role="radiogroup" aria-labelledby={labelledBy}>
    {options.map(option => <label key={option.id}>
      <input type="radio" name={name} checked={option.id === selected} disabled={disabled} onChange={() => onSelect(option.id)} />
      <span><strong>{toeicAnswerLabel(option.label, option.text)}</strong>{option.text.trim() && ` ${option.text}`}</span>
    </label>)}
  </div>;
}
