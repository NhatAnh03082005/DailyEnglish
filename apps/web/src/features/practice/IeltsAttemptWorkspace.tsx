import { startTransition, useEffect, useLayoutEffect, useOptimistic, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { AttemptSnapshot, Question } from "@/shared/api/generated/model";
import { Icon } from "@/shared/ui/Icon";

import type { PendingAnswer } from "./attempt-drafts";
import { IeltsChoiceOptions } from "./IeltsChoiceOptions";
import { MatchingAnswer, MatchingLayout } from "./IeltsMatching";
import { IeltsMultiChoice } from "./IeltsMultiChoice";
import { getSourceBlocks, GroupDirections, stripSourceDirections } from "./IeltsSourceGroups";
import { answeredQuestions } from "./ielts-choice-answers";
import { ListeningPlayer, ListeningQuestionImage } from "./ListeningMedia";
import { PassageDocuments } from "./PassageDocuments";
import { CompletionContext, completionDirections, completionPrompt, headingPrompt, mapInstructions } from "./PracticeQuestionPrompt";
import { PracticeSourceCredit } from "./PracticeSourceCredit";
import controls from "./AttemptWorkspaceControls.module.css";
import styles from "./IeltsAttemptWorkspace.module.css";

type Answers = Record<string, string>;
type Answer = (value: string, questionId: string) => Promise<void>;
type Section = { key: string; label: string; questions: Question[] };
type Group = { questions: Question[]; context?: string; directions?: string };

const minPassageWidth = 30;
const maxPassageWidth = 70;
const defaultPassageWidth = 50;
const readingWidthKey = "dailyenglish:ielts-reading:passage-width";

function readReadingWidth() {
  if (typeof window === "undefined") return defaultPassageWidth;
  try {
    const width = Number(window.localStorage.getItem(readingWidthKey));
    if (Number.isInteger(width) && width >= minPassageWidth && width <= maxPassageWidth) return width;
  } catch {
    // The divider still works when the browser blocks access to storage.
  }
  return defaultPassageWidth;
}

function saveReadingWidth(width: number) {
  try {
    window.localStorage.setItem(readingWidthKey, String(width));
  } catch {
    // Keep the current layout even when the preference cannot be saved.
  }
}

function isTextAnswer(question: Question) {
  return ["completion", "form-completion", "note-completion"].includes(question.questionType ?? "");
}

function wordLimitDirections(question: Question, reading = false) {
  const limit = question.maxWords ?? 1;
  if (reading && question.questionType === "note-completion" && limit <= 2) {
    const words = limit === 2 ? "ONE WORD AND/OR A NUMBER" : "ONE WORD OR A NUMBER";
    return `Complete the notes below. Choose ${words} from the passage for each answer.`;
  }
  return `Write no more than ${limit} ${limit === 1 ? "word" : "words"} for each answer.`;
}

function isMatching(question: Question) {
  return question.questionType === "matching" || question.questionType === "matching-headings";
}

function sharesOptions(first: Question, next: Question) {
  return first.options.length === next.options.length &&
    first.options.every((option, index) => {
      const candidate = next.options[index];
      return option.id === candidate.id && option.label === candidate.label && option.text === candidate.text;
    });
}

function paragraphLetters(question: Question) {
  return question.questionType === "matching" && question.options.length > 0 &&
    question.options.every(option => /^[A-Z]$/.test(option.label) && option.text.trim() === option.label);
}

function questionCopy(question: Question, reading = false) {
  const prompt = stripSourceDirections(question.prompt, question.sourceDirections);
  if (mapInstructions.test(prompt)) return { prompt: prompt.replace(mapInstructions, ""), directions: "Write the correct letter from the map." };
  const heading = headingPrompt.exec(prompt);
  if (heading) return { prompt: "Paragraph " + heading[1], directions: "Choose the correct heading for each paragraph." };
  const explicit = completionDirections(prompt);
  if (explicit.directions && (explicit.title || explicit.body.trim())) {
    return { prompt: [explicit.title, explicit.body].filter(Boolean).join("\n"), directions: explicit.directions };
  }
  if (question.questionType === "true-false-not-given") {
    const yesNo = question.options.some(option => option.text.trim().toUpperCase() === "YES");
    return { prompt, directions: yesNo ? "Choose YES/NO/NOT GIVEN." : "Choose TRUE/FALSE/NOT GIVEN." };
  }
  if (reading && paragraphLetters(question)) return { prompt, directions: "Which paragraph contains the following information?" };
  return {
    prompt,
    directions: isTextAnswer(question) ? wordLimitDirections(question, reading)
      : isMatching(question) ? "Choose the correct option for each question." : undefined,
  };
}

function getSections(snapshot: AttemptSnapshot, listening: boolean): Section[] {
  const noun = listening || snapshot.test.track === "general" ? "Section" : "Passage";
  const sections: Section[] = [];
  for (const question of snapshot.questions) {
    const key = question.part?.toString() ?? question.passage?.id ?? question.listening?.id ?? "all";
    let section = sections.at(-1);
    if (section?.key !== key) {
      const number = question.part || snapshot.test.part || sections.length + 1;
      section = { key, label: noun + " " + number, questions: [] };
      sections.push(section);
    }
    section.questions.push(question);
  }
  return sections;
}

function getGroups(questions: Question[], reading: boolean): Group[] {
  const groups: Group[] = [];
  for (const question of questions) {
    const previous = groups.at(-1);
    if (question.choiceGroup) {
      const { directions } = questionCopy(question);
      const size = question.choiceGroup.size;
      const count = ["", "ONE", "TWO", "THREE"][size] ?? size;
      const instruction = directions || `Choose ${count} ${size === 1 ? "answer" : "answers"} for each group.`;
      if (previous?.questions[0].choiceGroup?.size === question.choiceGroup.size && previous.directions === instruction) {
        previous.questions.push(question);
      } else {
        groups.push({ questions: [question], directions: instruction });
      }
      continue;
    }
    const completion = completionPrompt(question.prompt);
    if (completion) {
      if (previous?.context === completion.context) previous.questions.push(question);
      else groups.push({ questions: [question], context: completion.context });
      continue;
    }
    const { directions } = questionCopy(question, reading);
    const previousQuestion = previous?.questions[0];
    const sameMatchingBank = previousQuestion && isMatching(previousQuestion) && isMatching(question) &&
      previousQuestion.questionType === question.questionType && sharesOptions(previousQuestion, question);
    if (directions && previous?.directions === directions && previousQuestion && !previousQuestion.choiceGroup &&
        (isMatching(question) ? sameMatchingBank : !isMatching(previousQuestion))) {
      previous.questions.push(question);
    } else {
      groups.push({ questions: [question], directions });
    }
  }
  return groups;
}

function inlineSlots(group: Group, pending: PendingAnswer[]) {
  if (!group.context) return null;
  const numbers = Array.from(group.context.matchAll(/\[(\d+)\]/g), match => Number(match[1]));
  const slots = new Map(group.questions.map(q => [completionPrompt(q.prompt)!.blank, q]));
  if ([...slots.keys()].some(key => numbers.filter(number => number === key).length !== 1) ||
      group.questions.some(q => pending.some(item => item.mutation.questionId === q.id && item.conflict))) return null;
  return slots;
}

function QuestionJump({ question, done, marked, active, jump }: {
  question: Question;
  done: boolean;
  marked: boolean;
  active: boolean;
  jump: (id: string) => void;
}) {
  return <button type="button" className={"qnum " + styles.questionJump + (done ? " done" : "")}
    aria-label={["Question " + question.order, done && "Answered", marked && "Bookmarked"].filter(Boolean).join(" · ")}
    aria-current={active ? "true" : undefined} onClick={() => jump(question.id)}>
    {question.order}
    {marked && <Icon name="bookmark" className={styles.jumpBookmark} width={10} height={10} />}
  </button>;
}

export function IeltsAttemptWorkspace({ snapshot, displayed, pending, disabled, answer, resolve, retry, renderHeader, requestSubmit }: {
  snapshot: AttemptSnapshot;
  displayed: Answers;
  pending: PendingAnswer[];
  disabled: boolean;
  answer: Answer;
  resolve: (questionId: string, keepLocal: boolean) => Promise<void>;
  retry: () => void;
  renderHeader: (audio?: ReactNode, sectionLabel?: string, controls?: ReactNode) => ReactNode;
  requestSubmit?: () => void;
}) {
  const listening = snapshot.test.skill === "listening";
  const [activeId, setActiveId] = useState(snapshot.questions[0].id);
  const [mobilePane, setMobilePane] = useState<"passage" | "questions">("passage");
  const [passageWidth, setPassageWidth] = useState(() => listening ? defaultPassageWidth : readReadingWidth());
  const draggedPassageWidth = useRef<number | null>(null);
  const [flags, setFlags] = useState<string[]>([]);
  const [largeText, setLargeText] = useState(false);
  const questionPane = useRef<HTMLDivElement>(null);
  const sectionStrip = useRef<HTMLDivElement>(null);
  const overview = useRef<HTMLDialogElement>(null);
  const jumpTo = useRef<string>(null);
  const sections = getSections(snapshot, listening);
  const section = sections.find(part => part.questions.some(question => question.id === activeId)) ?? sections[0];
  const nextSection = sections[sections.indexOf(section) + 1];
  const activeQuestion = section.questions.find(question => question.id === activeId) ?? section.questions[0];
  const passages = [...new Map(section.questions.flatMap(q => q.passage ? [[q.passage.id, q.passage] as const] : [])).values()];
  const images = [...new Set(section.questions.flatMap(q => q.listening?.hasImage ? [q.listening.id] : []))]
    .map(id => {
      const questions = section.questions.filter(q => q.listening?.id === id);
      const anchor = questions.find(q => /^Label the (?:diagrams?|map)\b/im.test(q.prompt) || mapInstructions.test(q.prompt)) ?? questions[0];
      return { id, questionId: anchor.id };
    });
  const clip = listening ? activeQuestion.listening ?? section.questions.find(q => q.listening)?.listening : undefined;
  const split = !listening && passages.length > 0;
  const answered = answeredQuestions(snapshot.questions, displayed);
  const sectionCount = (part: Section) => part.questions.filter(q => answered.has(q.id)).length;
  const activeMarked = flags.includes(activeQuestion.id);

  function resizeReading(width: number) {
    const next = Math.max(minPassageWidth, Math.min(maxPassageWidth, Math.round(width)));
    setPassageWidth(next);
    return next;
  }

  function scrollToQuestion(id: string) {
    const panel = questionPane.current;
    const anchorId = section.questions.find(q => q.id === id)?.choiceGroup?.id ?? id;
    const target = document.getElementById("ielts-question-" + anchorId);
    if (!target || !panel || !panel.clientHeight) return;
    const group = target.closest<HTMLElement>("[data-first-question]");
    const anchor = group?.dataset.firstQuestion === anchorId ? group : target;
    panel.scrollTop += anchor.getBoundingClientRect().top - panel.getBoundingClientRect().top - 16;
    const table = target.closest<HTMLElement>(".completion-table-scroll");
    if (table) {
      const cell = target.getBoundingClientRect();
      const visible = table.getBoundingClientRect();
      if (cell.left < visible.left || cell.right > visible.right) table.scrollLeft += cell.left - visible.left - 8;
    }
    target.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (jumpTo.current) scrollToQuestion(jumpTo.current);
    jumpTo.current = null;
  });

  useLayoutEffect(() => {
    const strip = sectionStrip.current;
    const current = strip?.querySelector('.qnum[aria-current="true"]');
    if (!strip || !current) return;
    const viewport = strip.getBoundingClientRect();
    const button = current.getBoundingClientRect();
    const sectionButton = current.previousElementSibling ? current : current.parentElement?.previousElementSibling;
    const left = sectionButton?.getBoundingClientRect().left ?? button.left;
    if (left < viewport.left) strip.scrollLeft += left - viewport.left - 4;
    else if (button.right > viewport.right) strip.scrollLeft += button.right - viewport.right + 4;
  }, [activeQuestion.id]);

  function selectQuestion(questionId: string) {
    jumpTo.current = questionId;
    setMobilePane("questions");
    setActiveId(questionId);
    if (questionId === activeId && mobilePane === "questions") {
      // Selecting the same number should still return to that question after manual scrolling.
      scrollToQuestion(questionId);
      jumpTo.current = null;
    }
  }

  function chooseSection(part: Section) {
    questionPane.current?.scrollTo({ top: 0 });
    jumpTo.current = null;
    setActiveId(part.questions[0].id);
    setMobilePane(listening ? "questions" : "passage");
  }

  function toggleMark(id: string) {
    setFlags(current => current.includes(id) ? current.filter(flag => flag !== id) : [...current, id]);
  }

  function advance() {
    if (nextSection) chooseSection(nextSection);
    else requestSubmit?.();
  }

  function selectFromOverview(id: string) {
    overview.current?.close();
    selectQuestion(id);
  }

  const canAdvance = Boolean(nextSection || requestSubmit);
  const advanceLabel = nextSection ? nextSection.label : "Submit";
  const tools = <div className={styles.headerTools}>
    <button type="button" className={styles.toolButton} aria-label="Large text" title="Large text" aria-pressed={largeText}
      onClick={() => setLargeText(size => !size)}>Aa</button>
    <button type="button" className={styles.toolButton} aria-pressed={activeMarked}
          aria-label={(activeMarked ? "Remove bookmark for current question " : "Bookmark current question ") + activeQuestion.order}
          title={"Bookmark question " + activeQuestion.order}
          onClick={() => toggleMark(activeQuestion.id)}>
      <Icon name="bookmark" width={18} height={18} />
    </button>
  </div>;

  return <>{renderHeader(clip && <ListeningPlayer key={clip.id} attemptId={snapshot.id} clip={clip} compact showImage={false} english />, section.label, tools)}
  <main className={styles.workspace} data-large-text={largeText}>
    <div className={styles.stage} data-listening={listening} data-split={split}>
      <h1 className={styles.screenReaderOnly}>{listening ? "IELTS Listening" : "IELTS Reading"} · {section.label}</h1>
      {split && <div className={styles.mobileSwitch} role="group" aria-label="Reading view">
          <button type="button" aria-pressed={mobilePane === "passage"} onClick={() => setMobilePane("passage")}>Passage</button>
          <button type="button" aria-pressed={mobilePane === "questions"} onClick={() => setMobilePane("questions")}>Questions</button>
      </div>}

      <div className={styles.content} data-split={split} data-mobile-pane={mobilePane}
        style={split ? { "--reading-passage-width": `${passageWidth}%` } as CSSProperties : undefined}>
        {split && <section className={styles.passage} key={section.key} aria-label="Reading passage" tabIndex={0}>
          {passages.map(passage => <div key={passage.id}>
            <h2>{passage.title}</h2>
            <PassageDocuments passage={passage} />
          </div>)}
        </section>}
        {split && <div className={styles.readingDivider} role="separator" aria-orientation="vertical" tabIndex={0}
          aria-label="Resize reading panes" aria-valuemin={minPassageWidth} aria-valuemax={maxPassageWidth}
          aria-valuenow={passageWidth} aria-valuetext={`Passage ${passageWidth}%, questions ${100 - passageWidth}%`}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            draggedPassageWidth.current = null;
            event.currentTarget.focus({ preventScroll: true });
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const frame = event.currentTarget.parentElement!.getBoundingClientRect();
            if (frame.width) draggedPassageWidth.current = resizeReading((event.clientX - frame.left) * 100 / frame.width);
          }}
          onLostPointerCapture={() => {
            if (draggedPassageWidth.current !== null) saveReadingWidth(draggedPassageWidth.current);
            draggedPassageWidth.current = null;
          }}
          onKeyDown={event => {
            let next: number;
            switch (event.key) {
              case "ArrowLeft": next = passageWidth - 5; break;
              case "ArrowRight": next = passageWidth + 5; break;
              case "Home": next = minPassageWidth; break;
              case "End": next = maxPassageWidth; break;
              default: return;
            }
            event.preventDefault();
            saveReadingWidth(resizeReading(next));
          }}
          onDoubleClick={() => saveReadingWidth(resizeReading(defaultPassageWidth))}
        />}
        <section className={styles.questionsPane} ref={questionPane} key={section.key + "-questions"} aria-label="Questions" tabIndex={0}>
          <div className={styles.questions}>
            {getSourceBlocks(section.questions).flatMap(source => getGroups(source.questions, !listening).map((group, index) => {
              const first = group.questions[0];
              const slots = inlineSlots(group, pending);
              const completion = group.context ? completionDirections(stripSourceDirections(group.context, source.directions)) : null;
              const hasBank = first.options.length > 0 && (isMatching(first) || Boolean(completion && !isTextAnswer(first))) &&
                group.questions.every(question => sharesOptions(first, question));
              const matrix = !listening && hasBank && paragraphLetters(first);
              const bank = hasBank && !matrix ? first.id : undefined;
              const directions = source.directions
                ? (index === 0 ? source.directions : undefined)
                : (completion ? completion.directions || (isTextAnswer(first) ? wordLimitDirections(first, !listening) : "Choose the correct option for each gap.")
                  : group.directions);
              const renderQuestion = (question: Question, inline = false) =>
                <IeltsQuestion key={question.id} question={question} inline={inline} bank={bank} matrix={matrix}
                  value={displayed[question.id] ?? ""} marked={flags.includes(question.id)}
                  disabled={disabled} save={answer}
                  conflict={pending.find(item => item.mutation.questionId === question.id && item.conflict)?.conflict}
                  activate={() => setActiveId(question.id)}
                  mark={() => toggleMark(question.id)}
                  resolve={keepLocal => void resolve(question.id, keepLocal)} />;
              const content = <>
                {images.filter(image => group.questions.some(q => q.id === image.questionId)).map(image =>
                  <div className={styles.figure + " listening-media"} key={image.id}>
                    <ListeningQuestionImage attemptId={snapshot.id} clipId={image.id}
                      alt={listening ? "Question diagram" : "Reading diagram"} />
                  </div>)}
                {completion && <div className={styles.context}>
                  {completion.title && <p className={styles.tableTitle} lang="en">{completion.title}</p>}
                  <CompletionContext text={completion.body} english renderText={slots ? text =>
                    text.split(/(\[\d+\])/).map((part, index) => {
                      const question = index % 2 ? slots.get(Number(part.slice(1, -1))) : undefined;
                      return question ? renderQuestion(question, true) : part;
                    }) : undefined} />
                </div>}
                {first.choiceGroup ? Object.values(Object.groupBy(group.questions, q => q.choiceGroup!.id)).map(questions => {
                  const items = questions!;
                  const question = items[0];
                  return <IeltsMultiChoice key={question.id} questions={items} prompt={questionCopy(question).prompt} displayed={displayed}
                    disabled={disabled} pending={pending} flags={flags} save={answer} resolve={resolve}
                    activate={() => setActiveId(current => items.some(q => q.id === current) ? current : question.id)} mark={toggleMark} />;
                }) : matrix ? <div className={styles.paragraphMatrixScroll} tabIndex={0} role="region" aria-label="Paragraph matching">
                  <table className={styles.paragraphMatrix} style={{ minWidth: 198 + first.options.length * 40 }}>
                    <colgroup><col className={styles.paragraphQuestionColumn} /><col span={first.options.length} /></colgroup>
                    <thead><tr><th scope="col"><span className={styles.screenReaderOnly}>Question</span></th>
                      {first.options.map(option => <th key={option.id} scope="col">{option.label}</th>)}</tr></thead>
                    <tbody>{group.questions.map(question => renderQuestion(question))}</tbody>
                  </table>
                </div> : !slots && <div className={hasBank ? styles.matchingRows : undefined}>
                  {group.questions.map(question => renderQuestion(question))}
                </div>}
              </>;
              return <div className={styles.group} key={first.id} data-first-question={first.id}>
                {directions && <GroupDirections questions={source.directions ? source.questions : group.questions} text={directions} />}
                {bank ? <MatchingLayout id={bank} options={first.options} disabled={disabled}>{content}</MatchingLayout> : content}
              </div>;
            }))}
            <PracticeSourceCredit source={snapshot.test.source} english />
          </div>
        </section>
      </div>
    </div>
    <nav className={styles.navigation} aria-label="IELTS navigation">
      <div className={styles.navigationContent}>
        <div className={styles.progress}>
          <button type="button" className={styles.toolButton} aria-label="Question overview"
            title="Question overview" onClick={() => overview.current?.showModal()}>
            <Icon name="grid" width={18} height={18} />
          </button>
          <div>
            <strong>{section.label}</strong>
            <span>{sectionCount(section)}/{section.questions.length} answered</span>
          </div>
        </div>
        <div ref={sectionStrip} className={styles.sections} role="group" aria-label="Test sections">
          {sections.map(part => <div className={styles.sectionBundle} key={part.questions[0].id}>
            <button type="button" className={styles.sectionButton} aria-current={part === section ? "true" : undefined}
              onClick={() => chooseSection(part)}>
              <span>{part.label}</span>
            </button>
            {part === section && <div className={styles.questionStrip} role="group" aria-label={part.label + " questions"}>
              {part.questions.map(q => <QuestionJump key={q.id} question={q} done={answered.has(q.id)}
                marked={flags.includes(q.id)} active={q.id === activeQuestion.id} jump={selectQuestion} />)}
            </div>}
          </div>)}
        </div>
        <div className={styles.navigationActions}>
          {pending.length > 0 && <button type="button" className="btn btn-sm" onClick={retry}>Retry sync</button>}
          {canAdvance && <button type="button" className={styles.nextSection + " btn btn-red btn-sm"}
            aria-label={nextSection ? "Go to " + nextSection.label : "Submit from navigation"} onClick={advance}>
            {advanceLabel} <span aria-hidden="true">→</span>
          </button>}
        </div>
      </div>
    </nav>
    <dialog ref={overview} className={styles.overview} aria-labelledby="ielts-overview-title">
      <div className={styles.overviewHeader}>
        <div>
          <h2 id="ielts-overview-title">Question overview</h2>
          <p>{answered.size}/{snapshot.questions.length} answered</p>
        </div>
        <form method="dialog"><button type="submit" className="btn btn-sm">Close</button></form>
      </div>
      {sections.map(part => <div key={part.key} className={styles.overviewPart}>
        <h3>{part.label} <small>{sectionCount(part)}/{part.questions.length}</small></h3>
        <div role="group" aria-label={part.label + " questions"}>
          {part.questions.map(q => <QuestionJump key={q.id} question={q} done={answered.has(q.id)}
            marked={flags.includes(q.id)} active={q.id === activeQuestion.id} jump={selectFromOverview} />)}
        </div>
      </div>)}
    </dialog>
  </main></>;
}

function IeltsQuestion({ question, value, marked, conflict, disabled, inline, bank, matrix, activate, mark, save, resolve }: {
  question: Question;
  value: string;
  marked: boolean;
  conflict?: PendingAnswer["conflict"];
  disabled: boolean;
  inline: boolean;
  bank?: string;
  matrix: boolean;
  activate: () => void;
  mark: () => void;
  save: Answer;
  resolve: (keepLocal: boolean) => void;
}) {
  const headingId = "ielts-heading-" + question.id;
  const completion = completionPrompt(question.prompt);
  const { prompt } = questionCopy(question);
  const freeText = isTextAnswer(question);
  const select = completion || isMatching(question);
  const blank = freeText && !inline && !completion ? /_{2,}/.exec(prompt) : null;
  const optionText = (answer?: string) => question.options.find(o => o.id === answer)?.text || answer || "Blank";
  const controlDisabled = disabled || Boolean(conflict);
  const inputLabel = "Answer to question " + question.order;
  const [chosen, setChosen] = useOptimistic(value);
  const recordChoice = (choice: string) => startTransition(async () => {
    setChosen(choice);
    await save(choice, question.id);
  });
  const bookmarkLabel = (marked ? "Remove bookmark for question " : "Bookmark question ") + question.order;
  const bookmark = <button className={controls.flagButton + (inline ? " " + styles.inlineBookmark : "")}
    type="button" aria-pressed={marked} onClick={mark}
    aria-label={bookmarkLabel} title={bookmarkLabel}>
    <Icon name="bookmark" />
  </button>;
  const id = "ielts-question-" + question.id;
  const conflictPanel = conflict && <div className={styles.conflict} role="group" aria-label="Answer conflict">
    <p>Another tab saved a different answer.</p>
    <p>Saved answer <strong>{optionText(conflict.serverAnswer?.answer)}</strong></p>
    <p>Your draft <strong>{optionText(value)}</strong></p>
    <button type="button" className="btn btn-sm" onClick={() => resolve(false)}>Use saved answer</button>
    <button type="button" className="btn btn-red btn-sm" onClick={() => resolve(true)}>Keep draft</button>
  </div>;

  if (matrix) return <tr id={id} data-ielts-question onFocusCapture={activate} tabIndex={-1}>
    <th scope="row">
      <div className={styles.paragraphHeading}>
        <p className={styles.paragraphPrompt}><strong className={styles.questionIndex}>{question.order}.</strong><span>{prompt}</span></p>
        {bookmark}
      </div>
      {conflictPanel}
    </th>
    {question.options.map(option => <td key={option.id}>
      <label className={styles.paragraphOption}>
        <input className={styles.paragraphRadio} type="radio" name={question.id}
          aria-label={`Question ${question.order}: ${option.label}`}
          value={option.id} checked={chosen === option.id} disabled={controlDisabled}
          onClick={() => { if (chosen === option.id) recordChoice(""); }}
          onChange={() => recordChoice(option.id)} />
      </label>
    </td>)}
  </tr>;

  const input = freeText ? <IeltsTextAnswer value={value} label={inputLabel} maxWords={question.maxWords ?? 1}
    disabled={controlDisabled} save={text => save(text, question.id)} /> :
      bank ? <MatchingAnswer bank={bank} question={question} value={chosen} disabled={controlDisabled} inline={inline}
        label={inputLabel} choose={recordChoice} /> :
      select ? <select className={styles.select} aria-label={inputLabel} value={chosen} disabled={controlDisabled}
        onChange={event => recordChoice(event.currentTarget.value)}>
        <option value="">Select an answer</option>
        {question.options.map(option => <option key={option.id} value={option.id}>{option.label}. {option.text}</option>)}
      </select> :
      <IeltsChoiceOptions question={question} selected={[chosen]} labelledBy={headingId}
        disabled={controlDisabled} choose={recordChoice} />;
  if (inline) return <span data-ielts-question id={id} className={styles.inlineQuestion} onFocusCapture={activate} tabIndex={-1}>
    <span className={styles.inlineNumber}>{question.order}.</span>{input}{bookmark}
  </span>;

  return <article data-ielts-question id={id} className={styles.question}
    onFocusCapture={activate} tabIndex={-1} aria-labelledby={headingId}>
    <div className={styles.questionHeader}>
      <h3 id={headingId}>
        <span className={styles.questionIndex}>{question.order}.</span>
        <span>{blank ? <>
          {prompt.slice(0, blank.index)}
          <span className={styles.inlineQuestion}>{input}</span>
          {prompt.slice(blank.index + blank[0].length)}
        </> : completion ? "Gap " + completion.blank : prompt}</span>
      </h3>
      {bookmark}
    </div>
    {!blank && input}
    {conflictPanel}
  </article>;
}

function IeltsTextAnswer({ value, label, maxWords, disabled, save }: {
  value: string; label: string; maxWords: number; disabled: boolean;
  save: (answer: string) => Promise<void>;
}) {
  const [input, setInput] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastSent = useRef<string>(undefined);
  const invalid = Boolean(input?.trim() && input.trim().split(/\s+/).length > maxWords);
  useEffect(() => () => clearTimeout(timer.current), []);

  function commit(text: string) {
    clearTimeout(timer.current);
    const normalized = text.trim().replace(/\s+/g, " ");
    if (disabled || (normalized && normalized.split(" ").length > maxWords)) return;
    const previous = lastSent.current ?? value;
    if (normalized !== previous) {
      lastSent.current = normalized;
      void save(normalized);
    }
  }

  return <span className={styles.textAnswer}>
    <input type="text" aria-label={label} aria-invalid={invalid} disabled={disabled} maxLength={120} autoComplete="off"
      spellCheck={false} value={input ?? value}
      onFocus={() => { lastSent.current = undefined; }}
      onChange={event => {
        const text = event.currentTarget.value;
        setInput(text);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => commit(text), 350);
      }}
      onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur(); }}
      onBlur={event => {
        const text = event.currentTarget.value;
        if (input === undefined) return;
        commit(text);
        if (!invalid) setInput(undefined);
      }} />
    {invalid && <span role="alert">Answer exceeds the word limit.</span>}
  </span>;
}
