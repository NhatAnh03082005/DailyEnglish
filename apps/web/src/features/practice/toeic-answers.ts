export function toeicAnswerLabel(label: string) {
  return `${label}.`;
}

export function formatToeicAnswer(label: string, text?: string | null) {
  const answer = text?.trim();
  return answer ? `${toeicAnswerLabel(label)} ${answer}` : toeicAnswerLabel(label);
}
