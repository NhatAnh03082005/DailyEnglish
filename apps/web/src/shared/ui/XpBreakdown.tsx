import type { XpLine } from "@/shared/api/generated/model";
import styles from "./xp-breakdown.module.css";

const labels: Record<string, string> = {
  "legacy-practice": "Thưởng luyện đề trước đây",
  "legacy-vocabulary": "Thưởng học từ trước đây",
  "practice-completion": "Hoàn thành bài luyện",
  "practice-repeat": "Hoàn thành bài luyện lại",
  "target-met": "Đạt mục tiêu",
  "target-exceeded": "Vượt mục tiêu",
  "personal-record": "Kỷ lục cá nhân",
  "mistake-corrected": "Sửa đúng câu từng sai",
  "word-new": "Trả lời đúng từ mới",
  "word-due": "Ôn đúng từ đến hạn",
  "word-recall-3": "Nhớ lại sau 3 ngày",
  "word-recall-7": "Nhớ lại sau 7 ngày",
  "word-mastery": "Đạt mốc từ thành thạo",
  "quiz-completion": "Hoàn thành phiên học",
};

export function XpBreakdown({ rewards }: { rewards: XpLine[] }) {
  if (!rewards.length) return null;
  const amounts = new Map<string, number>();
  for (const { kind, xp } of rewards) amounts.set(kind, (amounts.get(kind) ?? 0) + xp);
  return <dl className={styles.rewards} aria-label="Chi tiết XP">
    {[...amounts].map(([kind, xp]) => <div key={kind}>
      <dt>{labels[kind] ?? "Điểm thưởng"}</dt><dd>+{xp.toLocaleString("vi-VN")} XP</dd>
    </div>)}
  </dl>;
}
