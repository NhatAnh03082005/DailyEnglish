import { getReadVocabularyWordAudioUrl } from "@/shared/api/generated/dailyEnglish";
import type { ExamType, ListVocabularyWordsParams, MemoryStatus, SavedWord, SavedWordSourceKind, VocabularyQuizMode } from "@/shared/api/generated/model";

export const vocabularyRoot = "/app/vocabulary";
export const sourceLabels: Record<SavedWordSourceKind, string> = {
  mistakes: "Câu sai", question: "Câu hỏi", passage: "Đoạn đọc", transcript: "Transcript",
};
export const memory: Record<MemoryStatus, [string, string]> = {
  new: ["Chưa học", "violet"], learning: ["Đang học", "gold"],
  remembered: ["Đã nhớ", "toeic"], mastered: ["Thành thạo", "green"],
};
export const modes: Record<VocabularyQuizMode, [string, string]> = {
  "choose-meaning": ["Chọn nghĩa đúng", "Chọn nghĩa tiếng Việt của từ tiếng Anh."],
  "choose-word": ["Chọn từ theo nghĩa", "Chọn từ tiếng Anh phù hợp với nghĩa đã cho."],
  "fill-blank": ["Điền từ vào câu", "Nhập đúng dạng từ còn thiếu trong câu."],
  listen: ["Nghe và chọn từ", "Phát âm thanh rồi chọn từ bạn nghe được."],
  rewrite: ["Viết lại từ", "Nhập từ tiếng Anh ở dạng gốc dựa vào nghĩa."],
};
export type WordFilters = Omit<ListVocabularyWordsParams, "exam">;
type Search = Record<string, string | string[] | undefined>;

export function readStudyOptions(query: Search) {
  const exam: ExamType | undefined = query.exam === "toeic" || query.exam === "ielts" ? query.exam : undefined;
  const source = Object.keys(sourceLabels).find(value => value === query.source) as SavedWordSourceKind | undefined;
  const memoryStatus = Object.keys(memory).find(value => value === query.memoryStatus) as MemoryStatus | undefined;
  const mode = (Object.keys(modes).find(value => value === query.mode) ?? "choose-meaning") as VocabularyQuizMode;
  const setId = typeof query.set === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.set)
    ? query.set : undefined;
  const filters: WordFilters = { source, memoryStatus, due: query.due === "1" || undefined,
    reviewMistakes: query.reviewMistakes === "1" || undefined };
  return { exam, filters: setId ? {} : filters, mode, setId };
}

export function studyHref(page: "quiz" | "flashcards", exam?: ExamType, filters: WordFilters = {}, mode?: VocabularyQuizMode, setId?: string) {
  const query = new URLSearchParams();
  if (exam) query.set("exam", exam);
  if (filters.due) query.set("due", "1");
  if (filters.source) query.set("source", filters.source);
  if (filters.memoryStatus) query.set("memoryStatus", filters.memoryStatus);
  if (filters.reviewMistakes) query.set("reviewMistakes", "1");
  if (mode) query.set("mode", mode);
  if (setId) query.set("set", setId);
  return `${vocabularyRoot}/${page}${query.size ? `?${query}` : ""}`;
}

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
export const reviewDate = (value: string) => date.format(new Date(value));

export function pronounce(word: SavedWord) {
  const synthesize = () => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(word.lemma);
    line.lang = "en-US";
    window.speechSynthesis.speak(line);
  };
  const url = word.pronunciationUrl?.startsWith("/api/vocabulary/words/media/")
    ? getReadVocabularyWordAudioUrl(word.id) : word.pronunciationUrl;
  if (url) void new Audio(url).play().catch(synthesize);
  else synthesize();
}
