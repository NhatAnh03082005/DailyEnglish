import type { LeaderboardCategory, LeaderboardMetric, LeaderboardPeriod } from "@/shared/api/generated/model";
import { routes } from "@/shared/lib/routes";

export const metrics = {
  xp: "XP",
  toeic: "TOEIC",
  ielts: "IELTS",
  targets: "Mục tiêu đạt",
  mastered: "Từ thành thạo",
  improvement: "Mức cải thiện",
} satisfies Record<LeaderboardMetric, string>;

export const categories = {
  "toeic-full": "TOEIC toàn bài",
  "toeic-listening": "TOEIC Listening",
  "toeic-reading": "TOEIC Reading",
  "ielts-academic-reading": "IELTS Academic Reading",
  "ielts-general-reading": "IELTS General Training Reading",
  "ielts-listening": "IELTS Listening",
} satisfies Record<LeaderboardCategory, string>;

export const periods = {
  current: "Tuần này",
  last: "Tuần trước",
  "all-time": "Mọi thời điểm",
} satisfies Record<LeaderboardPeriod, string>;

export const metricKeys = Object.keys(metrics) as LeaderboardMetric[];
const categoryKeys = Object.keys(categories) as LeaderboardCategory[];

export function allowedCategories(metric: LeaderboardMetric) {
  if (metric === "improvement") return categoryKeys;
  return categoryKeys.filter(key => key.startsWith(`${metric}-`));
}

export type RankingFilters = {
  metric: LeaderboardMetric;
  period: LeaderboardPeriod;
  category?: LeaderboardCategory;
  page: number;
};

export function readRankingFilters(query: Record<string, string | string[] | undefined>): RankingFilters {
  const metric = metricKeys.find(key => key === query.metric) ?? "xp";
  const period = query.period === "last" || query.period === "all-time" && metric === "xp" ? query.period : "current";
  const choices = allowedCategories(metric);
  const category = choices.find(key => key === query.category) ?? choices[0];
  const page = typeof query.page === "string" ? Number(query.page) : 1;
  return { metric, period, category, page: Number.isInteger(page) && page >= 1 && page <= 10000 ? page : 1 };
}

export function rankingHref({ metric, period, category, page }: RankingFilters) {
  const params = new URLSearchParams({ metric, period });
  if (category) params.set("category", category);
  if (page !== 1) params.set("page", String(page));
  return `${routes.leaderboard}?${params}`;
}
