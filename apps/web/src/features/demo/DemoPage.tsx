import { getSession } from "@/shared/auth/session";
import { backendAuthEnabled } from "@/shared/auth/config";

import { createDemo } from "./app";
import { DemoClient } from "./DemoClient";
import type { DemoOptions, DemoScreen } from "./demo-routes";

const browserDataScreens = new Set<DemoScreen>([
  "practice", "vocab", "exam-reading", "exam-listening", "results", "mistakes", "vocabulary-toeic", "vocabulary-ielts",
  "flashcards", "vocab-quiz", "profile", "pet", "leaderboard", "admin",
]);

export async function DemoPage(options: DemoOptions) {
  const session = await getSession();
  const demoOptions: DemoOptions = {
    ...options,
    practiceApi: backendAuthEnabled && options.screen === "practice",
    viewer: session ? {
      userId: session.userId,
      displayName: session.displayName,
      initials: session.initials,
      role: session.role,
      xp: session.isMock ? "2.480" : "0",
      streak: session.isMock ? 12 : 0,
      isMock: session.isMock,
    } : undefined,
  };
  const html = session && browserDataScreens.has(options.screen)
    ? '<main class="study-page"><div class="card card-pad" role="status">Đang đọc dữ liệu mẫu…</div></main>'
    : createDemo(demoOptions).markup();

  return <DemoClient html={html} key={JSON.stringify(demoOptions)} options={demoOptions} />;
}
