import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { clock, quiz as copy } from "@/content/quiz";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { playerPath, type LeaderboardPeriod } from "@/lib/quiz";
import type { Leaderboard } from "@/server/quiz/view";

const text = copy.leaderboard;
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
    <section
      aria-labelledby="leaderboard-title"
      className={cn("overflow-hidden rounded-xl border border-line bg-surface shadow-card max-sm:rounded-lg", className)}
    >
      <div className="bg-brand p-5.25 text-white">
        <p className="font-heading text-label text-gold-light uppercase">{copy.board.eyebrow}</p>
        <Heading id="leaderboard-title" className="mt-1.25 font-heading text-[20px] font-extrabold tracking-[-0.02em]">
          {board.period === "month" ? copy.board.titleMonth : copy.board.title}
        </Heading>
        <nav aria-label={text.periodsLabel} className="mt-3.25 flex flex-wrap gap-1.5">
          {periods.map((item) => (
            <Link
              key={item}
              href={hrefFor(item)}
              scroll={false}
              aria-current={item === board.period ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-sm border px-3.5 text-small font-bold transition sm:min-h-9",
                item === board.period
                  ? "border-orange-strong bg-orange-strong text-white"
                  : "border-white/20 text-forest-ink hover:border-white/50 hover:text-white",
              )}
            >
              {text.periods[item]}
            </Link>
          ))}
        </nav>
        {range && <p className="mt-2.5 text-small text-forest-ink">{range}</p>}
      </div>

      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">{text.empty}</p>
      ) : (
        <table className="w-full text-left">
          <caption className="sr-only">
            {text.title}: {text.periods[board.period]}
          </caption>
          <thead>
            <tr className="border-b border-line bg-cream text-[11px] font-extrabold tracking-[0.04em] whitespace-nowrap text-muted uppercase">
              <th scope="col" className="w-12 py-2.5 pr-1 pl-4 font-extrabold sm:pl-4.25">
                {text.columns.rank}
              </th>
              <th scope="col" className="w-11 py-2.5 pr-2 font-extrabold">
                {text.columns.photo}
              </th>
              <th scope="col" className="py-2.5 pr-2 font-extrabold">
                {text.columns.name}
              </th>
              <th scope="col" className="py-2.5 pr-2 text-right font-extrabold">
                {text.columns.score}
              </th>
              <th scope="col" className={cn("py-2.5 text-right font-extrabold", compact ? "pr-4 sm:pr-4.25" : "pr-4 sm:pr-3")}>
                {text.columns.time}
              </th>
              {!compact && (
                <th scope="col" className="hidden py-2.5 pr-4.25 text-right font-extrabold sm:table-cell">
                  {text.columns.attempted}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={`${row.rank}-${index}`}
                data-testid={testIds ? "leaderboard-row" : undefined}
                className={cn("border-b border-line", row.isYou && "bg-brand-soft")}
              >
                <td className="py-1.5 pr-1 pl-4 font-heading text-small font-extrabold text-muted tabular-nums sm:pl-4.25">
                  {row.rank}
                </td>
                <td className="py-1.5 pr-2">
                  <Avatar name={row.name} size="sm" decorative />
                </td>
                <td className="py-1.5 pr-2 text-sm font-bold break-words text-ink">
                  <Link
                    href={playerPath(row.userId)}
                    aria-label={text.viewProfile(row.name)}
                    data-testid={testIds ? "leaderboard-name" : undefined}
                    className="inline-flex min-h-11 items-center text-ink underline-offset-2 hover:text-brand hover:underline"
                  >
                    {row.name}
                  </Link>
                  {row.isYou && <span className="ml-1.5 text-small text-brand">({text.you})</span>}
                  <span className={cn("-mt-2 block pb-1 text-xs font-normal text-muted", !compact && "sm:hidden")}>
                    <span className="sr-only">{text.columns.attempted}: </span>
                    {formatDateTime(row.lastAttemptAt)}
                  </span>
                </td>
                <td className="py-1.5 pr-2 text-right text-small font-extrabold text-ink tabular-nums">{row.score}</td>
                <td className={cn("py-1.5 text-right text-small font-extrabold text-ink tabular-nums", compact ? "pr-4 sm:pr-4.25" : "pr-4 sm:pr-3")}>
                  {clock(row.seconds)}
                </td>
                {!compact && (
                  <td className="hidden py-1.5 pr-4.25 text-right text-small text-muted tabular-nums sm:table-cell">
                    {formatDateTime(row.lastAttemptAt)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {footer}
      {showNote ? (
        <p className="px-4.25 py-3 text-small leading-normal text-muted">{copy.board.note}</p>
      ) : (
        <div className="h-4" />
      )}
    </section>
  );
}
