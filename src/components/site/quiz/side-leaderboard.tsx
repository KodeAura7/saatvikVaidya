import Link from "next/link";
import { LeaderboardCard } from "@/components/site/quiz/leaderboard-card";
import { quiz as copy } from "@/content/quiz";
import type { Leaderboard } from "@/server/quiz/view";

/**
 * The top-five leaderboard beside the quizzes on /quiz and /quiz/[id], with
 * its This week / This month tabs on `path` and a link to the full board.
 */
export function SideLeaderboard({ board, path }: { board: Leaderboard; path: string }) {
  return (
    <LeaderboardCard
      board={board}
      limit={5}
      hrefFor={(item) => (item === "week" ? path : `${path}?board=${item}`)}
      className="lg-side"
      footer={
        <Link href={board.period === "week" ? "/quiz/leaderboard" : "/quiz/leaderboard?period=month"} className="lg-link">
          {copy.board.full} →
        </Link>
      }
    />
  );
}
