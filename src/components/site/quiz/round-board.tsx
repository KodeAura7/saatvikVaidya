import Link from "next/link";
import { clock, quiz as copy } from "@/content/quiz";
import { playerPath } from "@/lib/quiz";
import { LEADERBOARD_SIZE, type RoundBoardRow } from "@/server/quiz/view";

const text = copy.round;

/** One round's leaderboard, beside the round's rules. Public scores only, first name and last initial. */
export function RoundBoard({ rows }: { rows: RoundBoardRow[] }) {
  return (
    <aside className="lg-panel lg-roundboard" aria-labelledby="round-board-title" data-testid="round-board">
      <span className="lg-eyebrow">{text.boardKicker}</span>
      <h2 id="round-board-title" className="mt-1 font-heading text-[24px] font-extrabold tracking-[-0.03em] text-ink">
        {text.boardTitle}
      </h2>
      <p>{text.boardLead}</p>
      {rows.length === 0 ? (
        <p className="lg-standing-empty">{text.boardEmpty}</p>
      ) : (
        <div className="lg-standing-scroll">
          <table className="lg-boardtable">
            <thead>
              <tr>
                <th scope="col">{text.columns.rank}</th>
                <th scope="col">{text.columns.player}</th>
                <th scope="col">{text.columns.marks}</th>
                <th scope="col">{text.columns.time}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.userId} className={row.isYou ? "you" : undefined}>
                  <td>{row.rank}</td>
                  <td>
                    <Link href={playerPath(row.userId)} aria-label={copy.leaderboard.viewProfile(row.name)}>
                      <span className="lg-person">
                        <span className="lg-avatar" aria-hidden="true">
                          {row.name.charAt(0).toUpperCase()}
                        </span>
                        {row.name}
                        {row.isYou && ` (${copy.leaderboard.you})`}
                      </span>
                    </Link>
                  </td>
                  <td>{row.score}</td>
                  <td>{clock(row.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="lg-small">{text.boardCapacity(LEADERBOARD_SIZE)}</p>
    </aside>
  );
}
