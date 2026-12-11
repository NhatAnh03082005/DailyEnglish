import type { PracticeSource } from "@/shared/api/generated/model";

export function PracticeSourceCredit({ source, english = false }: { source: PracticeSource | undefined; english?: boolean }) {
  if (!source) return null;
  const changes = english && source.changes === "DailyEnglish chuyển ví dụ và bài điền giới từ thành câu trắc nghiệm, thêm lựa chọn và giải thích."
    ? "DailyEnglish adapted examples and preposition exercises into multiple-choice questions with explanations."
    : source.changes;
  return <p className="meta-item">
    {english ? "Source " : "Nguồn "}<a className="text-link" href={source.url}>{source.name}</a>
    {" · "}<a className="text-link" href={source.licenseUrl}>{source.license}</a>
    {" · "}{changes}
  </p>;
}
