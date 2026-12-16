import type { Metadata } from "next";
import Link from "next/link";
import { quizCardClass } from "@/components/site/quiz/quiz-challenge";
import { quizGroupPath } from "@/components/site/quiz/quiz-grid";
import { quiz as copy, clock } from "@/content/quiz";
import { formatDayMonth } from "@/lib/format";
import { playerPath } from "@/lib/quiz";
import { getSession } from "@/server/auth/session";
import { RoundSelect } from "@/components/site/quiz/round-select";
import { seal } from "@/components/site/quiz/daily-game";
import { hasPractice, listQuizGroups, listRounds, readRoundLeaderboard, type QuizBox } from "@/server/quiz/view";
import { roundOf } from "./params";

export const metadata: Metadata = { title: copy.metaTitle };

const text = copy.v3;
/** v10 gives each subject a soft colour; cycle through the same set per category. */
const colours = ["#b5e77b", "#ffd68a", "#9fd8c4", "#f6b99a", "#c9d9f2", "#e3c9ee"] as const;

/**
 * Quiz & Win in v10's league layout: hero, stats strip, the real weekly or
 * monthly standings, then the open and upcoming quizzes as cards filtered by
 * category (`?view=<key>`). Each card opens /quiz/[id].
 */
export default async function QuizPage({ searchParams }: PageProps<"/quiz">) {
  const query = await searchParams;
  const session = await getSession();
  const userId = session?.user.id ?? null;
  const [groups, rounds, practice] = await Promise.all([listQuizGroups(userId), listRounds(), hasPractice()]);
  const wanted = roundOf(query.round);
  const round = rounds.find((item) => item.id === wanted) ?? rounds[0] ?? null;
  const rows = round ? (await readRoundLeaderboard(round.id, userId)).slice(0, 10) : [];
  const viewKey = Array.isArray(query.view) ? query.view[0] : query.view;
  const shown = viewKey ? groups.find((group) => group.key === viewKey) : undefined;
  const visible = shown ? [shown] : groups;
  const total = groups.reduce((sum, group) => sum + group.quizzes.length, 0);
  const played = groups.reduce((sum, group) => sum + group.quizzes.filter((box) => box.played === "done").length, 0);

  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <span className="lg-eyebrow">{text.eyebrow}</span>
      </div>
      <div className="lg-hero">
        <div className="lg-herocopy">
          <span className="lg-lozenge">{text.lozenge}</span>
          <h1>{text.title}</h1>
          <p>{text.lead}</p>
          <div className="lg-heroactions">
            <Link href="#quizzes" className="lg-btn sun">
              {text.explore}
            </Link>
            <Link href={practice ? "/quiz/practice" : "/quiz/scratch"} className="lg-btn ghost">
              {text.boardCta}
            </Link>
          </div>
        </div>
        <div className="lg-art" aria-hidden="true">
          <svg viewBox="0 0 150 150" aria-hidden="true">
            <circle cx="75" cy="75" r="66" fill="#dfef9a" />
            <g stroke="#214b38" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M47 39H28v10c0 17 12 27 28 27m47-37h19v10c0 17-12 27-28 27" fill="#fff6c3" />
              <path d="M43 31h63l-4 32c-2 20-12 32-27 32S49 83 47 63z" fill="#ffc658" />
              <path d="m74 44 5 9 10 2-7 8 1 10-9-5-9 5 2-10-8-8 10-2z" fill="#fff6c3" strokeWidth="3" />
              <path d="M75 96v13m-10 1h20l9 10H56z" fill="#ffc658" />
            </g>
          </svg>
        </div>
      </div>

      <div className="lg-stats">
        <div>
          <strong>{total}</strong>
          <span>{text.statsOpen(total)}</span>
        </div>
        <div>
          <strong>{userId ? played : "–"}</strong>
          <span>{text.statsPlayed}</span>
        </div>
        <div>
          <strong>{text.statsRuleValue}</strong>
          <span>{text.statsRule}</span>
        </div>
      </div>

      <section id="lg-standings" className="lg-standing" aria-labelledby="lg-stand-title">
        <div>
          <span className="lg-eyebrow">{text.standingEyebrow}</span>
          <h2 id="lg-stand-title">{text.standingTitle}</h2>
          <p>{text.standingLead}</p>
          <Link href="/quiz/leaderboard" className="lg-link">
            {text.weeklyBoard}
          </Link>
        </div>
        {round && <RoundSelect rounds={rounds} current={round.id} />}
        <div className="lg-standing-results" aria-live="polite">
          {rows.length === 0 ? (
            <p className="lg-standing-empty">{round ? copy.leaderboard.empty : copy.none.noneScheduled}</p>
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
        </div>
      </section>

      <section className="lg-arcade" aria-labelledby="lg-arcade-head">
        <div className="lg-section-head">
          <span className="lg-eyebrow">{copy.daily.eyebrow}</span>
          <h2 id="lg-arcade-head">{copy.daily.title}</h2>
          <p>{copy.daily.lead}</p>
        </div>
        <div className="lg-bonus-grid">
          <article className="lg-bonus-card scratch">
            <div className="lg-bonus-copy">
              <span className="lg-kicker">{copy.daily.scratch.kicker}</span>
              <h3>{copy.daily.scratch.title}</h3>
              <p>{copy.daily.scratch.blurb}</p>
              <Link href="/quiz/scratch" className="lg-btn light">
                {copy.daily.scratch.open}
              </Link>
            </div>
            <span className="lg-bonus-art" aria-hidden="true">
              {seal}
            </span>
          </article>
          <article className="lg-bonus-card spin">
            <div className="lg-bonus-copy">
              <span className="lg-kicker">{copy.daily.spin.kicker}</span>
              <h3>{copy.daily.spin.title}</h3>
              <p>{copy.daily.spin.blurb}</p>
              <Link href="/quiz/spin" className="lg-btn light">
                {copy.daily.spin.open}
              </Link>
            </div>
            <span className="lg-bonus-art" aria-hidden="true">
              <span className="lg-wheel-box">
                <span className="lg-wheel-point" />
                <span className="lg-wheel" />
                <span className="lg-wheel-hub">✦</span>
              </span>
            </span>
          </article>
        </div>
        <p className="lg-bonus-disclaimer">{copy.daily.note}</p>
      </section>

      <section id="quizzes" aria-labelledby="lg-choose-head" className="scroll-mt-28">
        <div className="lg-section-head">
          <span className="lg-eyebrow">{copy.grid.title}</span>
          <h2 id="lg-choose-head">{text.chooseTitle}</h2>
          <p>{text.chooseLead}</p>
        </div>

        {groups.length === 0 ? (
          <div className={quizCardClass}>
            <h3>{copy.none.title}</h3>
            <p>{copy.none.noneScheduled}</p>
          </div>
        ) : (
          <>
            <nav className="lg-filter" aria-label={text.chooseTitle}>
              <Link href="/quiz#quizzes" scroll={false} aria-current={shown ? undefined : "page"}>
                {text.allGroups}
              </Link>
              {groups.map((group) => (
                <Link
                  key={group.key}
                  href={quizGroupPath(group.key)}
                  scroll={false}
                  data-testid="quiz-view-all"
                  aria-current={shown?.key === group.key ? "page" : undefined}
                >
                  {group.name ?? copy.grid.more}
                </Link>
              ))}
            </nav>
            <div className="lg-grid" data-testid="quiz-row">
              {visible.flatMap((group) => {
                const index = groups.indexOf(group);
                return group.quizzes.map((box) => (
                  <QuizCard key={box.id} box={box} group={group.name ?? copy.grid.more} colour={colours[index % colours.length]!} />
                ));
              })}
            </div>
          </>
        )}
      </section>
    </section>
  );
}

function QuizCard({ box, group, colour }: { box: QuizBox; group: string; colour: string }) {
  const when = box.open ? copy.grid.until(formatDayMonth(box.endsAt)) : copy.grid.opens(formatDayMonth(box.startsAt));
  const state = box.played === "done" ? copy.grid.played : box.played === "playing" ? copy.grid.playing : when;
  return (
    <article className="lg-card" style={{ "--lg-color": colour } as React.CSSProperties} data-testid="quiz-box">
      <div className="lg-cardtop">
        <span className="lg-sigil" aria-hidden="true">
          {box.glyph ?? text.sigil}
        </span>
        <small>{text.cardLabel(box.questionCount)}</small>
      </div>
      <p className="lg-muted">{group}</p>
      <h3>{box.title}</h3>
      <span className="lg-state">{state}</span>
      <Link href={`/quiz/${box.id}`} className="lg-link">
        {text.open}
      </Link>
    </article>
  );
}
