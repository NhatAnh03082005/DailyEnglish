const rawSiteUrl = process.env.SITE_URL?.trim();
const explicitProduction = process.env.APP_ENV === "production";

function normalizeSiteUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);
    if (explicitProduction && url.protocol !== "https:") return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

export const siteConfig = {
  name: "DailyEnglish",
  description:
    "Luyện TOEIC, IELTS và học từ vựng trong ngữ cảnh đề thi mỗi ngày.",
  siteUrl: normalizeSiteUrl(rawSiteUrl),
  isIndexable: explicitProduction && Boolean(normalizeSiteUrl(rawSiteUrl)),
  apiBaseUrl:
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api",
  useApiMocks: process.env.NEXT_PUBLIC_USE_API_MOCKS !== "false",
} as const;
