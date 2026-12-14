import type { Metadata } from "next";
import Link from "next/link";
import { LeaderboardCard } from "@/components/site/quiz/leaderboard-card";
import { quiz as copy } from "@/content/quiz";
import { formatDate } from "@/lib/format";
import type { LeaderboardPeriod } from "@/lib/quiz";
import { getSession } from "@/server/auth/session";
import { readLeaderboard } from "@/server/quiz/view";

export const metadata: Metadata = { title: copy.leaderboard.metaTitle };

const text = copy.leaderboard;

function periodOf(value: string | string[] | undefined): LeaderboardPeriod {
  return (Array.isArray(value) ? value[0] : value) === "month" ? "month" : "week";
}

/**
 * The weekly and monthly leaderboards (P2.3) in v10's league look: public,
 * first name and last initial only. A signed-in user also sees their own rank.
 */
export default async function LeaderboardPage({ searchParams }: PageProps<"/quiz/leaderboard">) {
  const period = periodOf((await searchParams).period);
  const session = await getSession();
  const board = await readLeaderboard(period, session?.user.id ?? null);

  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <Link href="/quiz" className="lg-link">
          ← {text.back}
        </Link>
      </div>
      <div className="lg-hero">
        <div className="lg-herocopy">
          <span className="lg-lozenge">{text.eyebrow}</span>
          <h1>{text.title}</h1>
          <p>{text.description}</p>
        </div>
      </div>
      <div className="lg-leaderboard-page">
        <LeaderboardCard
          board={board}
          testIds
          showNote={false}
          range={`${formatDate(board.from)} – ${formatDate(new Date(board.until.getTime() - 1))}`}
          hrefFor={(item) => (item === "week" ? "/quiz/leaderboard" : `/quiz/leaderboard?period=${item}`)}
          footer={
            session ? (
              <p role="status" data-testid="your-rank" className="lg-fact">
                {board.you ? text.yourRank(board.you.rank) : text.notRanked}
              </p>
            ) : null
          }
        />
        <div className="lg-actions">
          <Link href="/quiz" className="lg-btn primary">
            {text.play} →
          </Link>
        </div>
      </div>
    </section>
  );
}
