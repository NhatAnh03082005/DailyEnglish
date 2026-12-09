import type { Metadata } from "next";

import { DemoPage } from "@/features/demo/DemoPage";
import { Leaderboard } from "@/features/leaderboard/Leaderboard";
import { rankingHref, readRankingFilters } from "@/features/leaderboard/ranking-filters";
import { backendAuthEnabled } from "@/shared/auth/config";
import { requireSession } from "@/shared/auth/session";

export const metadata: Metadata = { title: "Bảng xếp hạng" };

export default async function Page({ searchParams }: PageProps<"/app/leaderboard">) {
  if (backendAuthEnabled) {
    const filters = readRankingFilters(await searchParams);
    const { displayName, initials, role } = await requireSession(rankingHref(filters));
    return <Leaderboard viewer={{ displayName, initials, role }} filters={filters} />;
  }
  return <DemoPage screen="leaderboard" />;
}
