import { seedJobs, type Job } from "./etl/data";
import { seedPractice, type Attempt } from "./practice/attempts";
import { seedProfile } from "./profile/data";
import { seedVocabulary, type Memory } from "./vocabulary/data";

export type MockData = {
  attempts: Record<string, Attempt>;
  bookmarks: string[];
  vocabulary: Record<string, Memory>;
  activities: Array<{ title: string; score: string; at: number; xp: number }>;
  profile: { name: string; toeic: number; ielts: number };
  xp: number;
  equipped: string;
  jobs: Job[];
  readNotifications: boolean;
};

function initialData(name: string, xp: number): MockData {
  const now = Date.now();
  const { attempts, bookmarks, activities } = seedPractice(now);
  return {
    attempts,
    bookmarks,
    vocabulary: seedVocabulary(now),
    activities,
    ...seedProfile(name, xp),
    jobs: seedJobs(now),
    readNotifications: false,
  };
}

export function createMockStore(userId: string, initialName = "", initialXp = 2480) {
  const key = `dailyenglish:mock:v1:${userId}`;
  let fallback = initialData(initialName, initialXp);
  function read(): MockData {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as MockData;
      window.localStorage.setItem(key, JSON.stringify(fallback));
    } catch {
      // Keep the demo usable in a browser that disables storage.
    }
    return fallback;
  }
  function update(change: (data: MockData) => void) {
    const data = read();
    change(data);
    fallback = data;
    try {
      window.localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // The current page can continue using the in-memory copy.
    }
    return data;
  }
  return { read, update };
}

export type MockStore = ReturnType<typeof createMockStore>;
