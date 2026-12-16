import type { ReactNode } from "react";
import Link from "next/link";
import { clock, quiz as copy } from "@/content/quiz";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { playerPath, type LeaderboardPeriod } from "@/lib/quiz";
import type { Leaderboard } from "@/server/quiz/view";

const text = copy.leaderboard;
/** "Anil D." → "AD": first letters of up to two words, as the initials avatar. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
const periods: LeaderboardPeriod[] = ["week", "month"];

type LeaderboardCardProps = {
  board: Leaderboard;
  /** Link for each period tab. */
  hrefFor: (period: LeaderboardPeriod) => string;
  /** How many rows to show (the side card shows the top five). */
  limit?: number;
  /** Heading level for the card title. */
  headingAs?: "h2" | "h3";
  /** Range line under the tabs, e.g. "6 Oct 2026 – 12 Oct 2026". */
  range?: string;
  /** Adds the e2e test ids on the full leaderboard page. */
  testIds?: boolean;
  /** Extra line under the rows (the signed-in user's own rank). */
  footer?: ReactNode;
  /** The ranking rule line at the bottom (off where the page already says it). */
  showNote?: boolean;
  className?: string;
};

/**
 * The v2 leaderboard card (`.leaderboard`): a dark green head with the gold
 * eyebrow, title and This week / This month pill tabs, then a table with
 * headings: Sr. no., photo (initials), name (links to the player's quiz
 * profile), marks, duration and the latest attempt time.
 */
export function LeaderboardCard({
  board,
  hrefFor,
  limit,
  headingAs: Heading = "h2",
  range,
  testIds = false,
  footer,
  showNote = true,
  className,
}: LeaderboardCardProps) {
  // The narrow side card puts the attempt time under the name instead of its own column.
  const compact = Boolean(limit);
  const shownYou = board.rows.some((row) => row.isYou);
  const rows = limit
    ? board.rows.slice(0, limit)
    : [...board.rows, ...(board.you && !shownYou ? [board.you] : [])];

  return (
    <section aria-labelledby="leaderboard-title" className={cn("lg-panel lg-board", className)}>
      <span className="lg-eyebrow">{copy.board.eyebrow}</span>
      <Heading id="leaderboard-title">{board.period === "month" ? copy.board.titleMonth : copy.board.title}</Heading>
      <nav aria-label={text.periodsLabel} className="lg-filter">
        {periods.map((item) => (
          <Link key={item} href={hrefFor(item)} scroll={false} aria-current={item === board.period ? "page" : undefined}>
            {text.periods[item]}
          </Link>
        ))}
      </nav>
      {range && <p className="lg-small">{range}</p>}

      {rows.length === 0 ? (
        <p className="lg-standing-empty">{text.empty}</p>
      ) : (
        <div className="lg-standing-scroll">
          <table className="lg-boardtable">
            <caption className="sr-only">
              {text.title}: {text.periods[board.period]}
            </caption>
            <thead>
              <tr>
                <th scope="col">{text.columns.rank}</th>
                <th scope="col">{text.columns.name}</th>
                <th scope="col">{text.columns.score}</th>
                <th scope="col">{text.columns.time}</th>
                {!compact && <th scope="col">{text.columns.attempted}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.rank}-${index}`} data-testid={testIds ? "leaderboard-row" : undefined} className={row.isYou ? "you" : undefined}>
                  <td>{row.rank}</td>
                  <td>
                    <Link
                      href={playerPath(row.userId)}
                      aria-label={text.viewProfile(row.name)}
                      data-testid={testIds ? "leaderboard-name" : undefined}
                    >
                      <span className="lg-person">
                        <span className="lg-avatar" aria-hidden="true">
                          {initials(row.name)}
                        </span>
                        {row.name}
                        {row.isYou && ` (${text.you})`}
                      </span>
                    </Link>
                  </td>
                  <td>{row.score}</td>
                  <td>{clock(row.seconds)}</td>
                  {!compact && <td className="lg-attempted">{formatDateTime(row.lastAttemptAt)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {footer}
      {showNote && <p className="lg-small">{copy.board.note}</p>}
    </section>
  );
}
