export function toeicAnswerLabel(label: string, text?: string | null) {
  return text?.trim() ? `${label}.` : label;
}

export function formatToeicAnswer(label: string, text?: string | null) {
  const answer = text?.trim();
  const prefix = toeicAnswerLabel(label, answer);
  return answer ? `${prefix} ${answer}` : prefix;
}
