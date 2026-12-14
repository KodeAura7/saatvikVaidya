import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { clock, quiz as copy } from "@/content/quiz";
import { threads } from "@/content/threads";
import { formatDate, formatDateTime } from "@/lib/format";
import { profilePath } from "@/lib/threads";
import { readPlayerProfile } from "@/server/quiz/view";

export const metadata: Metadata = { title: copy.player.metaTitle };

const text = copy.player;
const count = (n: number) => new Intl.NumberFormat("en-IN").format(n);

/**
 * A player's public quiz profile, opened by clicking a name on the
 * leaderboard. Open to everyone, like the leaderboard: the short name, account
 * type, quiz totals and recent quizzes. Nothing private is shown.
 */
export default async function PlayerPage({ params }: PageProps<"/quiz/players/[id]">) {
  const { id } = await params;
  const player = await readPlayerProfile(decodeURIComponent(id));
  if (!player) notFound();

  const stats = [
    { label: text.stats.played, value: count(player.quizzesPlayed) },
    { label: text.stats.points, value: count(player.totalPoints) },
    { label: text.stats.best, value: count(player.bestScore) },
    { label: text.stats.time, value: clock(player.totalSeconds) },
  ];

  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <Link href="/quiz/leaderboard" className="lg-link">
          ← {text.back}
        </Link>
      </div>
      <div className="lg-leaderboard-page">
        <section aria-labelledby="player-name" className="lg-panel">
          <div className="lg-player">
            <span className="lg-avatar lg-avatar-lg" aria-hidden="true">
              {player.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 id="player-name" className="lg-player-name">
                <span>{player.name}</span>
                {player.isDoctor && (
                  <BadgeCheck aria-label={threads.doctorBadge} role="img" className="lg-badge" />
                )}
              </h1>
              <p className="lg-small">
                {player.typeLabel} · {text.memberSince(formatDate(player.memberSince))}
              </p>
              {player.isDoctor && (
                <Link href={profilePath(player.id)} className="lg-link">
                  {text.doctorTalk}
                </Link>
              )}
            </div>
          </div>
          <dl aria-label={text.statsLabel} className="lg-stats lg-player-stats">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="lg-small">{stat.label}</dt>
                <dd>
                  <strong>{stat.value}</strong>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="player-recent" className="lg-panel lg-board">
          <h2 id="player-recent">{text.recentTitle}</h2>
          <div className="lg-standing-scroll">
            <table className="lg-boardtable">
              <thead>
                <tr>
                  <th scope="col">{text.columns.quiz}</th>
                  <th scope="col">{text.columns.score}</th>
                  <th scope="col">{text.columns.time}</th>
                  <th scope="col">{text.columns.attempted}</th>
                </tr>
              </thead>
              <tbody>
                {player.recent.map((attempt, index) => (
                  <tr key={index} data-testid="player-attempt">
                    <td>{attempt.quizTitle}</td>
                    <td>
                      {attempt.score}/{attempt.maxScore}
                    </td>
                    <td>{clock(attempt.seconds)}</td>
                    <td className="lg-attempted">{formatDateTime(attempt.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <p className="lg-small">{text.privacy}</p>
      </div>
    </section>
  );
}
