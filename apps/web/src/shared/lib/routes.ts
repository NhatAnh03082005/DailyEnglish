export const routes = {
  home: "/",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  changePassword: "/app/account/password",
  app: "/app",
  practicePart5: "/app/practice?exam=toeic&part=5",
  writing: "/app/practice?exam=ielts&skill=writing",
  vocabulary: "/app/vocabulary",
  vocabularyToeic: "/app/vocabulary/toeic",
  vocabularyIelts: "/app/vocabulary/ielts",
  flashcards: "/app/vocabulary/flashcards",
  vocabularyQuiz: "/app/vocabulary/quiz",
  progress: "/app/progress",
  pet: "/app/pet",
  leaderboard: "/app/leaderboard",
  adminEtl: "/admin/etl",
} as const;

export function safeReturnTo(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return routes.app;
  }

  try {
    const parsed = new URL(candidate, "http://dailyenglish.local");
    if (parsed.origin !== "http://dailyenglish.local") return routes.app;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return routes.app;
  }
}
