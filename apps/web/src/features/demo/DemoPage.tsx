import { getSession } from "@/shared/auth/session";
import { backendAuthEnabled } from "@/shared/auth/config";
import { BackendAuthUnavailable } from "@/shared/auth/backend";
import { readHomeProgress } from "@/features/progress/home-data";

import { createDemo } from "./app";
import { DemoClient } from "./DemoClient";
import type { DemoOptions, DemoScreen } from "./demo-routes";

const browserDataScreens = new Set<DemoScreen>([
  "practice", "vocab", "exam-reading", "exam-listening", "results", "mistakes", "vocabulary-toeic", "vocabulary-ielts",
  "flashcards", "vocab-quiz", "profile", "pet", "leaderboard", "admin",
]);

export async function DemoPage(options: DemoOptions) {
  const backendHome = backendAuthEnabled && options.screen === "home";
  const session = await getSession().catch(error => {
    if (backendHome && error instanceof BackendAuthUnavailable) return null;
    throw error;
  });
  const home = backendHome && session ? await readHomeProgress() : null;
  const demoOptions: DemoOptions = {
    ...options,
    backendHome,
    homeData: home ?? undefined,
    practiceApi: backendAuthEnabled && options.screen === "practice",
    viewer: session ? {
      userId: session.userId,
      displayName: session.displayName,
      initials: session.initials,
      role: session.role,
      xp: home ? home.summary.totalXp.toLocaleString("vi-VN") : session.isMock ? "2.480" : "0",
      streak: home?.summary.streakDays ?? (session.isMock ? 12 : 0),
      isMock: session.isMock,
    } : undefined,
  };
  const html = session && browserDataScreens.has(options.screen)
    ? '<main class="study-page"><div class="card card-pad" role="status">Đang đọc dữ liệu mẫu…</div></main>'
    : createDemo(demoOptions).markup();

  return <DemoClient html={html} key={JSON.stringify(demoOptions)} options={demoOptions} />;
}
