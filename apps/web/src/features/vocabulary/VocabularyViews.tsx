"use client";

import Link from "next/link";
import { useState } from "react";

import { routes } from "@/shared/lib/routes";
import { Brand } from "@/shared/ui/Brand";
import { Icon } from "@/shared/ui/Icon";

const words = {
  toeic: [
    ["acquisition","/ˌækwɪˈzɪʃn/","sự mua lại, sự đạt được","Part 7 · ETS 2024","Đã nhớ"],
    ["reimburse","/ˌriːɪmˈbɜːrs/","hoàn trả chi phí","Part 5 · Business","Đang học"],
    ["itinerary","/aɪˈtɪnəreri/","lịch trình chuyến đi","Part 3 · Travel","Đã nhớ"],
    ["prospective","/prəˈspektɪv/","tiềm năng, sắp tới","Part 6 · Hiring","Chưa học"],
    ["venue","/ˈvenjuː/","địa điểm tổ chức","Part 2 · Events","Thành thạo"],
  ],
  ielts: [
    ["viability","/ˌvaɪəˈbɪləti/","khả năng tồn tại, tính khả thi","Reading · Passage 2","Đang học"],
    ["biodiversity","/ˌbaɪoʊdaɪˈvɜːrsəti/","đa dạng sinh học","Academic Reading","Đã nhớ"],
    ["unprecedented","/ʌnˈpresɪdentɪd/","chưa từng có tiền lệ","Listening · Section 3","Đã nhớ"],
    ["sustainable","/səˈsteɪnəbl/","bền vững","Reading · Environment","Thành thạo"],
    ["hypothesis","/haɪˈpɒθəsɪs/","giả thuyết","Academic Reading","Chưa học"],
  ],
} as const;

function statusClass(status: string) { return status === "Chưa học" ? "status-new" : status === "Đang học" ? "status-learning" : status === "Thành thạo" ? "status-mastered" : "status-remembered"; }

export function VocabularyHub() {
  return <div className="vocab-hub-page vocab-hub-showcase"><header className="page-head vocab-hub-head"><div><p className="eyebrow">Học từ vựng</p><h1>Chọn bộ từ muốn học</h1><p>Ưu tiên từ đến hạn, từ trong câu sai và từ xuất hiện nhiều trong đề thi.</p></div><Link className="btn btn-violet" href={routes.flashcards}>Ôn 18 từ đến hạn</Link></header><section className="action-panel vocab-set-panel vocab-set-panel-expanded"><article className="action-card vocab-set-card toeic-set"><span className="action-icon"><Icon name="book" /></span><h2>Từ vựng TOEIC</h2><p>386 từ đã lưu · 12 từ đến hạn · Tập trung môi trường công sở, kinh doanh và dịch vụ.</p><div className="action-options"><Link className="choice-pill" href={routes.vocabularyToeic}>Mở thư viện</Link><Link className="choice-pill" href={`${routes.vocabularyQuiz}?exam=toeic`}>Kiểm tra nhanh</Link><Link className="choice-pill" href={`${routes.flashcards}?exam=toeic`}>Flashcard</Link></div></article><article className="action-card vocab-set-card ielts-set"><span className="action-icon"><Icon name="book" /></span><h2>Từ vựng IELTS</h2><p>248 từ đã lưu · 6 từ đến hạn · Học thuật, khoa học, xã hội và các chủ đề Reading.</p><div className="action-options"><Link className="choice-pill" href={routes.vocabularyIelts}>Mở thư viện</Link><Link className="choice-pill" href={`${routes.vocabularyQuiz}?exam=ielts`}>Kiểm tra nhanh</Link><Link className="choice-pill" href={`${routes.flashcards}?exam=ielts`}>Flashcard</Link></div></article></section></div>;
}

export function VocabularyLibrary({ type }: { type: "toeic" | "ielts" }) {
  const toeic = type === "toeic";
  const exam = toeic ? "TOEIC" : "IELTS";
  return <div className={`vocab-page ${toeic ? "toeic-library" : "ielts-library"}`}><header className="page-head vocab-library-head"><div><p className="eyebrow">Thư viện cá nhân</p><h1>Từ vựng {exam}</h1><p>Từ được lưu trực tiếp từ đề thi, transcript và các câu bạn từng trả lời sai.</p></div><div className="page-actions"><Link className={`btn ${toeic ? "btn-primary" : "btn-red"} vocab-review-btn`} href={`${routes.flashcards}?exam=${type}`}>Ôn {toeic ? "12" : "6"} từ đến hạn</Link></div></header><section className="vocab-summary"><div className="card vocab-main-stat"><div className="vocab-ring" /><div className="vocab-goal-copy"><span className={`tag ${type}`}>Mục tiêu tháng</span><h2>{toeic ? "386 / 600" : "248 / 400"} từ đã nhớ</h2><p>Còn {toeic ? "214" : "152"} từ để đạt mục tiêu tháng 12.</p></div></div><div className="card compact-stat"><span className={`stat-icon ${toeic ? "blue" : "red"}`}><Icon name="book" /></span><strong>{toeic ? "12" : "6"}</strong><span>Đến hạn hôm nay</span></div><div className="card compact-stat"><span className="stat-icon green"><Icon name="check" /></span><strong>126</strong><span>Đã thành thạo</span></div><div className="card compact-stat"><span className="stat-icon gold"><Icon name="flame" /></span><strong>12</strong><span>Ngày học liên tục</span></div></section><div className="card toolbar vocab-toolbar"><div className="tabs"><button className="tab active" type="button">Tất cả</button><button className="tab" type="button">Đến hạn</button><button className="tab" type="button">Từ câu sai</button><button className="tab" type="button">Đã thành thạo</button></div><div className="filters"><div className="select-wrap"><select><option>Mọi nguồn</option><option>Reading</option><option>Listening</option></select></div><button className="btn btn-sm" type="button"><Icon name="progress" /> Bộ lọc</button></div></div><section className="card vocab-list-card"><div className="vocab-list-head"><span>Từ vựng</span><span>Nghĩa</span><span>Nguồn</span><span>Chủ đề</span><span>Trạng thái</span></div>{words[type].map(([word, phonetic, meaning, source, status]) => <div className="vocab-row" key={word}><div className="word-cell"><button className="sound-btn" aria-label={`Nghe phát âm ${word}`} type="button">♪</button><div><strong>{word}</strong><small>{phonetic}</small></div></div><div className="meaning-cell">{meaning}</div><div className="source-cell">{source}</div><span className={`tag ${type}`}>{exam}</span><select className={`state-select ${statusClass(status)}`} defaultValue={status}><option>{status}</option><option>Chưa học</option><option>Đang học</option><option>Đã nhớ</option><option>Thành thạo</option></select></div>)}</section></div>;
}

function StudyTop({ progress, count }: { progress: number; count: string }) {
  return <header className="study-top"><Brand /><div className="study-progress"><i style={{ width: `${progress}%` }} /></div><span className="study-count">{count}</span><Link className="icon-btn" href={routes.vocabulary}>×</Link></header>;
}

export function FlashcardsView({ exam = "toeic" }: { exam?: "toeic" | "ielts" }) {
  const [flipped, setFlipped] = useState(false);
  const ielts = exam === "ielts";
  return <main className="study-page"><StudyTop progress={38} count="7 / 18" /><div className="flash-stage"><div className="flash-meta">Bộ từ đến hạn · {ielts ? "IELTS" : "TOEIC"}</div><button className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped((value) => !value)} type="button"><span className="flashcard-inner"><span className="flash-face flash-front"><span className="word-type">{ielts ? "Adjective · IELTS Reading" : "Verb · TOEIC Part 5"}</span><strong className="flash-word">{ielts ? "sustainable" : "reimburse"}</strong><span className="phonetic">{ielts ? "/səˈsteɪnəbl/" : "/ˌriːɪmˈbɜːrs/"}</span><span className="flash-audio">♪</span><span className="flip-hint">↻ Chạm để xem nghĩa</span></span><span className="flash-face flash-back"><span className={`tag ${exam}`}>{exam.toUpperCase()} · {ielts ? "Environment" : "Business"}</span><strong className="flash-meaning">{ielts ? "bền vững, có thể duy trì lâu dài" : "hoàn trả, bồi hoàn chi phí"}</strong><span className="definition"><b>English:</b> {ielts ? "able to continue over a period of time without harming the environment." : "to pay back money to someone who has spent it for an official purpose."}</span><span className="context-quote">“{ielts ? "The city needs a sustainable transport system." : "Employees will be reimbursed for reasonable travel expenses."}”</span><span className="flip-hint">↻ Chạm để xem lại từ</span></span></span></button><div className="flash-controls"><button className="rate-btn again" type="button"><strong>Chưa nhớ</strong><small>Ôn lại sau 1 phút</small></button><button className="rate-btn hard" type="button"><strong>Khó</strong><small>Ôn lại sau 1 ngày</small></button><button className="rate-btn good" type="button"><strong>Đã nhớ</strong><small>Ôn lại sau 3 ngày</small></button><button className="rate-btn easy" type="button"><strong>Rất dễ</strong><small>Ôn lại sau 7 ngày</small></button></div></div></main>;
}

export function VocabularyQuizView({ exam = "toeic" }: { exam?: "toeic" | "ielts" }) {
  const [answer, setAnswer] = useState<string | null>(null);
  return <main className="study-page"><StudyTop progress={60} count="9 / 15" /><section className="card quiz-card"><span className="quiz-kicker">Chọn nghĩa đúng</span><h1>“The new policy is expected to be <span className="quiz-word">implemented</span> next month.”</h1><p className="quiz-context">Chọn nghĩa phù hợp nhất của từ được nhấn mạnh trong ngữ cảnh trên.</p><div className="quiz-options">{[["A","được triển khai, thực hiện"],["B","được đề xuất, kiến nghị"],["C","được trì hoãn, dời lại"],["D","được thay thế, đổi mới"]].map(([key, text]) => <button className={`quiz-option ${answer === key ? (key === "A" ? "correct" : "wrong") : ""}`} key={key} onClick={() => setAnswer(key)} type="button"><span className="answer-key">{key}</span><span>{text}</span></button>)}</div><div className="divider" /><div className="quiz-footer"><span className="small muted">Chuỗi đúng: <b>6 câu</b></span><button className={exam === "ielts" ? "btn btn-red" : "btn btn-primary"} type="button">Câu tiếp theo</button></div></section></main>;
}
