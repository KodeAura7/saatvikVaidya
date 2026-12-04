import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { Avatar } from "@/components/ui/avatar";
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
    <>
      <PageHero eyebrow={copy.leaderboard.eyebrow} title={player.name} titleAs="p" />
      <div className="bg-cream pt-7 pb-19 sm:pt-9.5 md:pt-13.5 md:pb-24">
        <div className="shell">
          <div className="mx-auto max-w-170">
            <Link
              href="/quiz/leaderboard"
              className="mb-4 inline-flex min-h-11 items-center text-small font-bold text-brand hover:underline"
            >
              ← {text.back}
            </Link>

            <section
              aria-labelledby="player-name"
              className="rounded-xl border border-line bg-surface p-6 shadow-card max-sm:rounded-lg max-sm:p-4"
            >
              <div className="flex items-center gap-4">
                <Avatar
                  name={player.name}
                  size="lg"
                  decorative
                  className="size-18 rounded-[20px] text-h3 max-sm:size-14 max-sm:rounded-[16px]"
                />
                <div className="min-w-0 flex-1">
                  <h1 id="player-name" className="flex items-center gap-2 text-h3 text-ink">
                    <span className="break-words">{player.name}</span>
                    {player.isDoctor && (
                      <BadgeCheck
                        aria-label={threads.doctorBadge}
                        role="img"
                        className="size-5 shrink-0 fill-orange-strong text-orange-strong [&_path:last-child]:stroke-surface"
                      />
                    )}
                  </h1>
                  <p className="mt-0.5 text-small text-muted">
                    {player.typeLabel} · {text.memberSince(formatDate(player.memberSince))}
                  </p>
                  {player.isDoctor && (
                    <Link
                      href={profilePath(player.id)}
                      className="mt-1 inline-flex min-h-11 items-center text-small font-bold text-brand hover:underline"
                    >
                      {text.doctorTalk}
                    </Link>
                  )}
                </div>
              </div>

              <dl aria-label={text.statsLabel} className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.map((stat) => (
                  <div key={stat.label} className="rounded-md bg-brand-soft p-3">
                    <dt className="text-xs text-muted">{stat.label}</dt>
                    <dd className="mt-0.5 font-heading text-[20px] font-extrabold text-ink tabular-nums">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section
              aria-labelledby="player-recent"
              className="mt-5 overflow-hidden rounded-xl border border-line bg-surface shadow-card max-sm:rounded-lg"
            >
              <h2 id="player-recent" className="px-4.25 pt-4 pb-3 font-heading text-[18px] font-extrabold text-ink">
                {text.recentTitle}
              </h2>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-y border-line bg-cream text-[11px] font-extrabold tracking-[0.04em] whitespace-nowrap text-muted uppercase">
                    <th scope="col" className="py-2.5 pr-2 pl-4.25 font-extrabold">
                      {text.columns.quiz}
                    </th>
                    <th scope="col" className="py-2.5 pr-2 text-right font-extrabold">
                      {text.columns.score}
                    </th>
                    <th scope="col" className="py-2.5 pr-4.25 text-right font-extrabold sm:pr-3">
                      {text.columns.time}
                    </th>
                    <th scope="col" className="hidden py-2.5 pr-4.25 text-right font-extrabold sm:table-cell">
                      {text.columns.attempted}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {player.recent.map((attempt, index) => (
                    <tr key={index} data-testid="player-attempt" className="border-b border-line last:border-b-0">
                      <td className="py-3 pr-2 pl-4.25 text-sm font-bold break-words text-ink">
                        {attempt.quizTitle}
                        <span className="block text-xs font-normal text-muted sm:hidden">
                          <span className="sr-only">{text.columns.attempted}: </span>
                          {formatDateTime(attempt.submittedAt)}
                        </span>
                      </td>
                      <td className="py-3 pr-2 text-right text-small font-extrabold whitespace-nowrap text-ink tabular-nums">
                        {attempt.score}/{attempt.maxScore}
                      </td>
                      <td className="py-3 pr-4.25 text-right text-small font-extrabold text-ink tabular-nums sm:pr-3">
                        {clock(attempt.seconds)}
                      </td>
                      <td className="hidden py-3 pr-4.25 text-right text-small text-muted sm:table-cell">
                        {formatDateTime(attempt.submittedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <p className="mt-4 text-small text-muted">{text.privacy}</p>
          </div>
        </div>
      </div>
    </>
  );
}
