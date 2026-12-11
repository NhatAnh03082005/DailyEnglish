import styles from "./IeltsAttemptWorkspace.module.css";

type SourceQuestion = { order: number; part?: number; sourceGroup?: number; sourceDirections?: string };

export function getSourceBlocks<T extends SourceQuestion>(questions: T[]) {
  const blocks: Array<{ part?: number; group?: number; directions?: string; questions: T[] }> = [];
  for (const question of questions) {
    const previous = blocks.at(-1);
    if (previous && previous.part === question.part &&
        previous.group === question.sourceGroup && previous.directions === question.sourceDirections) {
      previous.questions.push(question);
    } else {
      blocks.push({ part: question.part, group: question.sourceGroup, directions: question.sourceDirections, questions: [question] });
    }
  }
  return blocks;
}

export function stripSourceDirections(text: string, directions?: string) {
  if (!directions?.trim()) return text;
  const words = text.matchAll(/\S+/g);
  let end = 0;
  for (const word of directions.trim().split(/\s+/)) {
    const match = words.next().value;
    if (!match || match[0] !== word) return text;
    end = match.index + match[0].length;
  }
  return text.slice(end).trimStart();
}

function questionRange(questions: Pick<SourceQuestion, "order">[]) {
  const ranges: Array<{ first: number; last: number }> = [];
  for (const { order } of questions) {
    const previous = ranges.at(-1);
    if (previous && order === previous.last + 1) previous.last = order;
    else ranges.push({ first: order, last: order });
  }
  const label = ranges.map(({ first, last }) => first === last ? String(first) : first + "–" + last).join(", ");
  return (questions.length === 1 ? "Question " : "Questions ") + label;
}

export function GroupDirections({ questions, text }: { questions: Pick<SourceQuestion, "order">[]; text: string }) {
  return <div className={styles.groupDirections} lang="en">
    <h2>{questionRange(questions)}</h2>
    <p>{text.trim().replace(/\s+/g, " ").split(
      /((?:NO MORE THAN )?(?:ONE|TWO|THREE) WORDS?(?:(?: AND\/OR| OR) A NUMBER)?(?: ONLY)?|A NUMBER ONLY)/g,
    ).map((part, index) => index % 2 ? <strong key={index}>{part}</strong> : part)}</p>
  </div>;
}
