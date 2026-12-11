import { routes } from "@/shared/lib/routes";
import type { HomeProgress } from "@/shared/api/generated/model";

const destinations = {
  home: routes.home,
  toeic: "/app/practice?exam=toeic",
  ielts: "/app/practice?exam=ielts",
  practice: "/app/practice",
  vocab: routes.vocabulary,
  "vocab-due": `${routes.flashcards}?due=1`,
  "vocabulary-toeic": routes.vocabularyToeic,
  "vocabulary-ielts": routes.vocabularyIelts,
  flashcards: routes.flashcards,
  "vocab-quiz": routes.vocabularyQuiz,
  profile: routes.progress,
  pet: routes.pet,
  leaderboard: routes.leaderboard,
  admin: routes.adminEtl,
  login: routes.login,
  register: routes.register,
} as const;

const attemptDestinations = {
  "exam-reading": "reading",
  "exam-listening": "listening",
  results: "results",
  mistakes: "mistakes",
} as const;

export type DemoScreen = keyof typeof destinations | keyof typeof attemptDestinations;
export type DemoOptions = {
  screen: DemoScreen;
  exam?: "toeic" | "ielts";
  part?: string;
  readingTrack?: "academic" | "general";
  ieltsSection?: string;
  ieltsSkill?: "reading" | "listening";
  practiceScope?: "full" | "skill" | "mini" | "type";
  practiceSkill?: "reading" | "listening";
  practiceQuestionCount?: string;
  practiceQuestionType?: string;
  miniPart?: string;
  catalogSearch?: string;
  catalogCollection?: string;
  catalogStatus?: string;
  catalogSort?: string;
  catalogSavedOnly?: boolean;
  attemptId?: string;
  practiceApi?: boolean;
  backendHome?: boolean;
  homeData?: HomeProgress;
  viewer?: {
    userId: string;
    displayName: string;
    initials: string;
    role: "learner" | "admin";
    xp: string;
    streak: number | "–";
    isMock: boolean;
  };
};
export type DemoState = {
  resultMode: "toeic" | "ielts";
  setupMode: "simulation" | "practice";
  attemptTarget?: string;
  attemptTime?: string;
  attemptTitle?: string;
  attemptQuestions?: number;
  attemptPart?: string;
};

export type DemoQuery = Record<string, string | string[] | undefined>;

export function examFromQuery(query: DemoQuery, fallback: "toeic" | "ielts" = "toeic") {
  return query.exam === "ielts" || query.exam === "toeic" ? query.exam : fallback;
}

export function demoHref(to: DemoScreen, options: DemoOptions, state: DemoState) {
  if (to in attemptDestinations) {
    const segment = attemptDestinations[to as keyof typeof attemptDestinations];
    if (options.screen === "home" && !options.viewer) {
      if (to === "mistakes") return "/app/attempts/business-travel-sample/mistakes?exam=toeic";
      return to === "exam-reading" ? destinations.ielts : routes.practicePart5;
    }
    const attemptId = options.attemptId ?? "00000000-0000-4000-8000-000000000101";
    const exam = options.screen === "home" && to === "exam-reading" ? "ielts" : state.resultMode;
    const query = new URLSearchParams({ exam });
    if (state.attemptTitle) query.set("test", state.attemptTitle);
    if (state.attemptTarget) query.set("target", state.attemptTarget);
    if (state.attemptTime) query.set("time", state.attemptTime);
    if (state.attemptTitle) query.set("mode", state.setupMode);
    return `/app/attempts/${encodeURIComponent(attemptId)}/${segment}?${query}`;
  }

  return destinations[to as keyof typeof destinations];
}
