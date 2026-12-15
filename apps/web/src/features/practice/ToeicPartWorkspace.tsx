import { useEffect, useRef, useState } from "react";
import { Icon } from "@/shared/ui/Icon";
import type { AttemptSnapshot, Question } from "@/shared/api/generated/model";
import type { PendingAnswer } from "./attempt-drafts";
import { ListeningPlayer, ListeningQuestionImage } from "./ListeningMedia";
import { PassageDocuments } from "./PassageDocuments";
import { PracticeSourceCredit } from "./PracticeSourceCredit";
import { AttemptAnswers } from "./AttemptAnswers";
import controls from "./AttemptWorkspaceControls.module.css";
import styles from "./ToeicPartWorkspace.module.css";

const partTitles: Record<number, string> = {
  1: "Photographs", 2: "Question–Response", 3: "Conversations", 4: "Talks",
  5: "Incomplete Sentences", 6: "Text Completion", 7: "Reading Comprehension",
};

function groupQuestions(questions: Question[]) {
  const groups: Question[][] = [];
  for (const question of questions) {
    const lastGroup = groups.at(-1);
    const first = lastGroup?.[0];
    if (lastGroup && first && (question.passage || question.listening) &&
        first.passage?.id === question.passage?.id && first.listening?.id === question.listening?.id) {
      lastGroup.push(question);
    } else {
      groups.push([question]);
    }
  }
  return groups;
}

const partLabel = (part: number) => part ? `Part ${part}` : "Questions";
const questionAnchor = (id: string) => `toeic-question-${id}`;
function questionPrompt(prompt: string) {
  if (/^Chọn (?:câu mô tả đúng|câu đáp phù hợp|lời đáp phù hợp nhất)/.test(prompt)) return "";
  return prompt.replace(/^Chọn đáp án cho chỗ trống (\d+) trong đoạn đọc\.$/, "Choose the best answer for blank $1.");
}

type WorkspaceProps = {
  snapshot: AttemptSnapshot;
  displayed: Record<string, string>;
  pending: PendingAnswer[];
  disabled: boolean;
  listeningExpired: boolean;
  canCompleteListening: boolean;
  showNavigation: boolean;
  answer: (questionId: string, answer: string) => Promise<void>;
  resolve: (questionId: string, keepLocal: boolean) => void;
  retry: () => void;
  onCompleteListening: () => void;
};

export function ToeicPartWorkspace({ snapshot, displayed, pending, disabled, listeningExpired, canCompleteListening,
  showNavigation, answer, resolve, retry, onCompleteListening }: WorkspaceProps) {
  const firstPart = snapshot.test.selection?.part || snapshot.test.part || 0;
  const byPart = new Map<number, Question[]>();
  for (const question of snapshot.questions) {
    const part = question.part ?? firstPart;
    if ((snapshot.toeicPhase === "listening" && part >= 5) || (snapshot.toeicPhase === "reading" && part <= 4)) continue;
    const group = byPart.get(part);
    if (group) group.push(question);
    else byPart.set(part, [question]);
  }
  const parts = [...byPart.keys()].sort((a, b) => a - b);
  const [selection, setSelection] = useState<{ part: number; questionId?: string; focusPart?: boolean }>();
  const [flags, setFlags] = useState<string[]>([]);
  const layout = useRef<HTMLDivElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const activePart = selection && byPart.has(selection.part) ? selection.part : parts[0];
  const selectedQuestionId = selection?.part === activePart ? selection.questionId : undefined;
  const nextPart = parts.find(part => part > activePart);
  const questions = byPart.get(activePart) ?? [];
  const partTwo = activePart === 2;
  const groups = partTwo ? questions.map(question => [question]) : groupQuestions(questions);
  const listening = activePart ? activePart < 5 : (snapshot.test.selection?.skill ?? snapshot.test.skill) === "listening";
  const count = (items: Question[]) => items.filter(question => Boolean(displayed[question.id])).length;
  const conflicts = new Map(pending.filter(entry => entry.conflict).map(entry => [entry.mutation.questionId, entry.conflict]));

  useEffect(() => {
    const header = layout.current?.previousElementSibling;
    const workspace = layout.current;
    const sidebar = navigation.current;
    if (!header || !workspace || !sidebar) return;
    const updateLayout = () => {
      workspace.style.setProperty("--exam-header-height", `${header.getBoundingClientRect().height}px`);
      workspace.style.setProperty("--exam-navigation-height", `${sidebar.getBoundingClientRect().height}px`);
    };
    const observer = new ResizeObserver(updateLayout);
    observer.observe(header);
    observer.observe(sidebar);
    updateLayout();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!selection && snapshot.toeicPhase !== "reading") return;
    const target = document.getElementById(selectedQuestionId ? questionAnchor(selectedQuestionId) : "toeic-part-header");
    if (!target) return;
    const headerHeight = layout.current?.previousElementSibling?.getBoundingClientRect().height ?? 0;
    const navigationHeight = window.matchMedia("(max-width: 900px)").matches ? navigation.current?.getBoundingClientRect().height ?? 0 : 0;
    window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - headerHeight - navigationHeight - 14, behavior: "instant" });
    if (selectedQuestionId || selection?.focusPart || (snapshot.toeicPhase === "reading" && selection?.part !== activePart))
      target.focus({ preventScroll: true });
  }, [activePart, selectedQuestionId, selection, snapshot.toeicPhase]);

  function choosePart(part: number) { setSelection({ part }); }
  function jump(questionId: string) { setSelection({ part: activePart, questionId }); }

  const skills = [
    { name: "Listening", parts: parts.filter(part => part ? part < 5 : listening) },
    { name: "Reading", parts: parts.filter(part => part ? part >= 5 : !listening) },
  ].filter(skill => skill.parts.length);
  const visibleQuestions = [...byPart.values()].flat();

  return <div className={styles.layout} data-navigation-hidden={!showNavigation} ref={layout}>
    <aside id="toeic-question-list" hidden={!showNavigation} className={styles.navigation + " " + controls.navigationCard}
      ref={navigation} aria-label="TOEIC question list">
      <h2>Question list</h2>
      <p className={controls.progress}><span className={styles.mobileSkill}>{listening ? "Listening · " : "Reading · "}</span>
        {count(visibleQuestions)}/{visibleQuestions.length} answered</p>
      <div className={styles.skillGroups}>
        {skills.map(skill => <section key={skill.name} aria-label={skill.name}>
          <h3>{skill.name}</h3>
          {skill.parts.map(part => {
            const items = byPart.get(part) ?? [];
            return <div key={part} className={controls.part}>
              <button className={controls.partButton} type="button" aria-current={activePart === part ? "true" : undefined}
                onClick={() => choosePart(part)}><span>{partLabel(part)}</span><small>{count(items)}/{items.length}</small></button>
              {activePart === part && <div className={controls.questionGrid} role="group" aria-label={`${partLabel(part)} questions`}>
                {items.map(question => <button key={question.id} type="button"
                  className={`qnum${displayed[question.id] ? " done" : ""}${flags.includes(question.id) ? " flagged" : ""}`}
                  aria-label={`Question ${question.order}${displayed[question.id] ? " · Answered" : ""}${flags.includes(question.id) ? " · Bookmarked" : ""}`}
                  aria-current={selectedQuestionId === question.id ? "true" : undefined}
                  onClick={() => jump(question.id)}>{question.order}</button>)}
              </div>}
            </div>;
          })}
        </section>)}
      </div>
      <div className={controls.mobileControls}>
        <label className="field">Part<select value={activePart} onChange={event => choosePart(Number(event.target.value))}>
          {skills.map(skill => <optgroup label={skill.name} key={skill.name}>
            {skill.parts.map(part => <option key={part} value={part}>{partLabel(part)}</option>)}
          </optgroup>)}
        </select></label>
        <label className="field">Jump to question<select value={selectedQuestionId ?? ""} onChange={event => jump(event.target.value)}>
          <option value="" disabled>Select question</option>
          {questions.map(question => <option key={question.id} value={question.id}>{question.order}{displayed[question.id] ? " · Answered" : ""}</option>)}
        </select></label>
      </div>
    </aside>
    <main className={styles.content}>
      <header className={styles.partHeader} id="toeic-part-header" tabIndex={-1}>
        <div><p className="eyebrow">{listening ? "Listening" : "Reading"}</p>
          <h2>{partLabel(activePart)}{partTitles[activePart] ? ` · ${partTitles[activePart]}` : ""}</h2></div>
        <span>{count(questions)}/{questions.length} answered</span>
      </header>
      {listeningExpired && <p role="status">Listening time has ended. Only saved answers count. Confirm to start Reading.</p>}
      {pending.length > 0 && <button className="btn" type="button" onClick={retry}>Retry sync</button>}
      <div className={`${styles.questionGroups}${partTwo ? ` ${styles.partTwoGroups}` : ""}`}>{groups.map(group => {
        const first = group[0];
        const last = group[group.length - 1];
        const { listening: clip, passage } = first;
        const playClip = !snapshot.fullListeningClipId && !listeningExpired;
        const sharedMaterial = passage || (clip && (playClip || clip.hasImage));
        const groupLabel = [3, 4, 6, 7].includes(activePart) && group.length > 1
          ? `Questions ${first.order}–${last.order}` : undefined;
        const groupTitleId = `toeic-group-${first.id}`;
        return <section key={first.id} aria-labelledby={groupLabel ? groupTitleId : undefined}
          className={`card ${styles.group}${sharedMaterial ? ` ${styles.withMaterial}` : ""}`}>
          {groupLabel && <h3 id={groupTitleId} className={styles.groupHeading}>{groupLabel}</h3>}
          {sharedMaterial && <div className={styles.material}>
            {clip && (!playClip ? (clip.hasImage && <div className="listening-media">
              <ListeningQuestionImage attemptId={snapshot.id} clipId={clip.id} alt="Listening image" />
            </div>) : <ListeningPlayer attemptId={snapshot.id} clip={clip} compact deferAudio english />)}
            {passage && <section aria-label="Reading passage">
              {(!groupLabel || !/^Câu \d/.test(passage.title)) && <h3>{passage.title.replace(/^Câu /, "Questions ")}</h3>}
              <PassageDocuments passage={passage} />
            </section>}
          </div>}
          <div className={styles.questions}>
            {group.map(question => {
              const selected = displayed[question.id];
              const conflict = conflicts.get(question.id);
              const flagged = flags.includes(question.id);
              const prompt = questionPrompt(question.prompt.trim());
              const labelFor = (value?: string) => question.options.find(option => option.id === value)?.text || value || "Blank";
              const titleId = `${questionAnchor(question.id)}-title`;
              return <article className={styles.question} key={question.id} id={questionAnchor(question.id)} tabIndex={-1}
                aria-labelledby={titleId}>
                <div className={styles.questionHeader}>
                  <h3 id={titleId}><span>{question.order}{prompt ? "." : ""}</span>{prompt && <span>{prompt}</span>}</h3>
                  <button type="button" className={controls.flagButton} aria-pressed={flagged}
                    aria-label={`${flagged ? "Remove bookmark for" : "Bookmark"} question ${question.order}`}
                    onClick={() => setFlags(previous => flagged ? previous.filter(id => id !== question.id) : [...previous, question.id])}>
                    <Icon name="bookmark" />
                  </button>
                </div>
                <AttemptAnswers name={question.id} labelledBy={titleId} options={question.options} selected={selected}
                  disabled={disabled || Boolean(conflict)} onSelect={optionId => void answer(question.id, optionId)} />
                {conflict && <div className={`card card-pad ${styles.conflict}`} role="group" aria-label={`Answer conflict for question ${question.order}`}>
                  <p>Another tab saved a different answer.</p>
                  <p>Saved answer <strong>{labelFor(conflict.serverAnswer?.answer)}</strong></p>
                  <p>Your draft <strong>{labelFor(selected)}</strong></p>
                  <div className="page-actions"><button type="button" className="btn" onClick={() => resolve(question.id, false)}>Use saved answer</button>
                    <button type="button" className="btn btn-primary" onClick={() => resolve(question.id, true)}>Keep draft</button></div>
                </div>}
              </article>;
            })}
          </div>
        </section>;
      })}</div>
      <PracticeSourceCredit source={snapshot.test.source} english />
      {nextPart !== undefined && <div className={styles.partFooter}>
        <button className="btn btn-primary" type="button" onClick={() => setSelection({ part: nextPart, focusPart: true })}>
          {partLabel(nextPart)} <span aria-hidden="true">→</span>
        </button>
      </div>}
      {nextPart === undefined && snapshot.toeicPhase === "listening" && <div className={styles.partFooter}>
        <button className="btn btn-primary" type="button" disabled={!canCompleteListening} onClick={onCompleteListening}>
          Part 5 <span aria-hidden="true">→</span>
        </button>
      </div>}
    </main>
  </div>;
}
