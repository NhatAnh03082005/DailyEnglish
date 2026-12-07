import { routes } from "@/shared/lib/routes";

import type { DemoScreen } from "../../demo-routes";
import { leaderboardView, type Ranking } from "../../screens/LeaderboardScreen";
import { petView } from "../../screens/LumiScreen";
import { activityDetail, goalsForm, profileForm, profileView } from "../../screens/ProfileScreen";
import type { ViewTools } from "../../view-helpers";
import type { MockHost } from "../host";
import { examRoute } from "../practice/attempts";
import { items } from "./data";

export function createProfileMock(host: MockHost) {
  const { root, viewer, store, redraw, showToast, dialog } = host;
  let historyFilter = "all";
  let rank: Ranking = "xp";
  let rankPeriod = "current";
  let owned = false;

  const displayName = () => store.read().profile.name || viewer.displayName;

  function click(element: HTMLElement) {
    const action = element.dataset.mock;
    const value = element.dataset.value ?? "";
    switch (action) {
      case "edit-profile":
        dialog("Chỉnh sửa hồ sơ", profileForm(displayName()));
        return true;
      case "edit-goals":
        dialog("Điều chỉnh mục tiêu", goalsForm(store.read().profile));
        return true;
      case "history-filter":
        historyFilter = value;
        break;
      case "history-detail": {
        const data = store.read();
        const entry = data.activities[Number(value)];
        if (entry) {
          const attempt = Object.values(data.attempts).find(({ submittedAt, title }) => submittedAt === entry.at && title === entry.title);
          const href = attempt ? examRoute(attempt, "results") : routes.vocabulary;
          dialog(entry.title, activityDetail(entry, href, Boolean(attempt)));
        }
        return true;
      }
      case "rank-filter":
        rank = value as Ranking;
        break;
      case "pet-filter":
        owned = value === "owned";
        break;
      case "pet-closet":
        root.querySelector("#lumi-closet")?.scrollIntoView({ block: "start" });
        root.querySelector<HTMLElement>("#lumi-closet .tabs .active")?.focus({ preventScroll: true });
        return true;
      case "equip": {
        const { xp } = store.read();
        if (items.some((item) => item.name === value && item.xp <= xp)) {
          store.update((next) => { next.equipped = value; });
          showToast("Đã trang bị cho Lumi");
        }
        break;
      }
      default:
        return false;
    }
    redraw();
    return true;
  }

  function change(select: HTMLSelectElement) {
    if (select.dataset.mockChange !== "rank-period") return false;
    rankPeriod = select.value;
    return true;
  }

  function submit(kind: string, form: FormData) {
    if (kind === "profile") {
      const name = String(form.get("name") ?? "").trim();
      if (!name) return;
      store.update((data) => { data.profile.name = name; });
    } else if (kind === "goals") {
      store.update((data) => {
        data.profile.toeic = Number(form.get("toeic"));
        data.profile.ielts = Number(form.get("ielts"));
      });
    } else {
      return;
    }
    redraw();
  }

  function decorate() {
    const data = store.read();
    const xp = root.querySelector(".topbar .top-stat.xp span");
    if (xp) xp.textContent = `${data.xp.toLocaleString("vi-VN")} XP`;
    const name = root.querySelector(".user-popover-head strong");
    if (name) name.textContent = displayName();
    if (displayName() !== viewer.displayName) {
      const initials = displayName().trim().split(/\s+/).slice(-2).map((part) => Array.from(part)[0]).join("").toUpperCase();
      root.querySelectorAll(".user-menu-wrap .avatar, .user-popover-head .sm-avatar").forEach((avatar) => { avatar.textContent = initials; });
    }
  }

  return {
    click, change, submit, decorate,
    view(to: DemoScreen, tools: ViewTools) {
      switch (to) {
        case "profile":
          return profileView(store.read(), displayName(), historyFilter, tools);
        case "pet":
          return petView(store.read(), owned, tools);
        case "leaderboard":
          return leaderboardView(store.read(), displayName(), rank, rankPeriod, tools);
        default:
          return undefined;
      }
    },
  };
}
