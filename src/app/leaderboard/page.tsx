import { getLeaderboard, type LeaderboardRow } from "@/lib/leaderboard.server";
import { LeaderboardView } from "./leaderboard-view";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  let rows: LeaderboardRow[] = [];
  let error: string | null = null;
  try {
    rows = await getLeaderboard();
  } catch {
    error = "Couldn't load the leaderboard.";
  }
  return <LeaderboardView rows={rows} error={error} />;
}
