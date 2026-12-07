import type { Exam } from "../types";

export type Word = { term: string; phonetic: string; meaning: string; source: string; exam: Exam };

export const words: Word[] = [
  { term: "reimburse", phonetic: "/ˌriːɪmˈbɜːrs/", meaning: "hoàn trả chi phí", source: "Part 5 · Business", exam: "toeic" },
  { term: "itinerary", phonetic: "/aɪˈtɪnəreri/", meaning: "lịch trình chuyến đi", source: "Listening · Travel", exam: "toeic" },
  { term: "venue", phonetic: "/ˈvenjuː/", meaning: "địa điểm tổ chức", source: "Listening · Events", exam: "toeic" },
  { term: "prospective", phonetic: "/prəˈspektɪv/", meaning: "tiềm năng, sắp tới", source: "Part 5 · Hiring", exam: "toeic" },
  { term: "effective", phonetic: "/ɪˈfektɪv/", meaning: "có hiệu lực", source: "Part 5 · Office Policy", exam: "toeic" },
  { term: "viability", phonetic: "/ˌvaɪəˈbɪləti/", meaning: "tính khả thi", source: "Reading · Urban Farming", exam: "ielts" },
  { term: "biodiversity", phonetic: "/ˌbaɪəʊdaɪˈvɜːsəti/", meaning: "đa dạng sinh học", source: "Reading · Environment", exam: "ielts" },
  { term: "sustainable", phonetic: "/səˈsteɪnəbl/", meaning: "bền vững", source: "Reading · Environment", exam: "ielts" },
  { term: "unprecedented", phonetic: "/ʌnˈpresɪdentɪd/", meaning: "chưa từng có tiền lệ", source: "Listening · Section 4", exam: "ielts" },
];

export type Memory = { correct: number; wrong: number; due: number; fromMistake?: boolean };

export function seedVocabulary(now: number): Record<string, Memory> {
  return Object.fromEntries(words.filter(({ term }) => term !== "effective").map(({ term }, index) => [
    term, { correct: index % 3, wrong: 0, due: index % 3 === 2 ? now + 86_400_000 : 0 },
  ]));
}

export function quizOptions(word: Word, index: number) {
  const distractors = words.filter((candidate) => candidate.term !== word.term).slice(0, 3);
  const correctIndex = index % 4;
  distractors.splice(correctIndex, 0, word);
  return { choices: distractors, correctIndex };
}
