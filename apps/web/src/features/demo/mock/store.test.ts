import { afterEach, describe, expect, it, vi } from "vitest";

import { createMockStore, type MockData } from "./store";

afterEach(() => vi.unstubAllGlobals());

describe("mock data in localStorage", () => {
  it("loads and updates a v1 record with data from every feature", () => {
    const saved: MockData = {
      attempts: {
        draft: {
          id: "draft", title: "Bài luyện đang làm", exam: "toeic", skill: "reading", mode: "practice",
          target: 2, duration: null, startedAt: 10, answers: { 0: 1 }, flags: [0], index: 1,
        },
      },
      bookmarks: ["Bài luyện đang làm"],
      vocabulary: { effective: { correct: 2, wrong: 1, due: 0, fromMistake: true } },
      activities: [{ title: "Kiểm tra từ vựng", score: "2/4", at: 20, xp: 10 }],
      profile: { name: "Tên đã lưu", toeic: 900, ielts: 7.5 },
      xp: 2600,
      equipped: "Tai nghe",
      jobs: [{ id: "ETL-01", source: "Study4", url: "https://example.test/collection", startedAt: 30, failure: true, media: false, snapshot: true }],
      readNotifications: true,
    };
    const key = "dailyenglish:mock:v1:existing-user";
    const value = JSON.stringify(saved);
    const storage = new Map([[key, value]]);
    vi.stubGlobal("window", { localStorage: { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) } });

    const store = createMockStore("existing-user", "Tên mặc định mới", 0);
    expect(store.read()).toEqual(saved);
    expect(storage.get(key)).toBe(value);

    store.update((data) => { data.profile.name = "Tên mới"; });
    const reopened = createMockStore("existing-user").read();
    expect(reopened).toEqual({ ...saved, profile: { ...saved.profile, name: "Tên mới" } });
    expect(createMockStore("another-user").read().profile.name).toBe("");
  });
});
