import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { quiz as copy } from "@/content/quiz";
import { cn } from "@/lib/cn";
import { formatDayMonth } from "@/lib/format";
import type { QuizBox, QuizGroup } from "@/server/quiz/view";

const text = copy.grid;

/** One soft tint per category, in turn, so neighbouring groups look apart. */
const tones = [
  "bg-brand-soft text-brand",
  "bg-orange-soft text-orange-ink",
  "bg-gold-soft text-gold-ink",
  "bg-blue-soft text-blue",
] as const;

/** Where a group's View all link goes: /quiz with just that group, as a grid. */
export const quizGroupPath = (key: string) => `/quiz?view=${encodeURIComponent(key)}#quizzes`;

/**
 * The /quiz boxes: a heading per category with a View all link, then a row
 * of quiz boxes that scrolls sideways, each a tinted square with the quiz's
 * mark and its title under it. With `expanded` (one group's View all page)
 * the boxes wrap in a grid instead: three across on phones, four from
 * tablets up. Every box opens /quiz/[id].
 */
export function QuizGrid({ groups, expanded = false }: { groups: QuizGroup[]; expanded?: boolean }) {
  return (
    <div className="flex flex-col gap-8 sm:gap-10">
      {groups.map((group, index) => {
        const headingId = `quiz-group-${group.key}`;
        const name = group.name ?? text.more;
        const tone = tones[index % tones.length]!;
        return (
          <section key={group.key} aria-labelledby={headingId}>
            <div className="flex items-center justify-between gap-3">
              <h2 id={headingId} className="font-heading text-[20px] font-extrabold tracking-[-0.02em] text-ink sm:text-h3">
                {name}
              </h2>
              {!expanded && (
                <Link
                  href={quizGroupPath(group.key)}
                  aria-label={text.viewAllLabel(name)}
                  data-testid="quiz-view-all"
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-extrabold text-brand hover:underline"
                >
                  {text.viewAll}
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
              )}
            </div>
            {expanded ? (
              <ul className="mt-3.5 grid grid-cols-3 gap-x-2.5 gap-y-4 sm:mt-4.5 sm:grid-cols-4 sm:gap-x-4 sm:gap-y-5.5">
                {group.quizzes.map((box) => (
                  <li key={box.id} className="min-w-0">
                    <QuizBoxLink box={box} tone={tone} />
                  </li>
                ))}
              </ul>
            ) : (
              <ul
                data-testid="quiz-row"
                className="scrollbar-none -mx-1 mt-2 flex snap-x snap-mandatory scroll-px-1 gap-2.5 overflow-x-auto px-1 pt-1.5 pb-2 sm:mt-3 sm:gap-4"
              >
                {group.quizzes.map((box) => (
                  <li key={box.id} className="w-26 shrink-0 snap-start sm:w-36">
                    <QuizBoxLink box={box} tone={tone} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function QuizBoxLink({ box, tone }: { box: QuizBox; tone: string }) {
  const when = box.open ? text.until(formatDayMonth(box.endsAt)) : text.opens(formatDayMonth(box.startsAt));
  return (
    <Link
      href={`/quiz/${box.id}`}
      data-testid="quiz-box"
      className="group flex flex-col items-center gap-2 rounded-lg text-center focus-visible:outline-offset-4"
    >
      <span
        aria-hidden
        className={cn(
          "relative grid aspect-square w-full place-items-center overflow-hidden rounded-lg border border-line font-serif-hindi text-[34px] leading-none font-bold transition-shadow group-hover:shadow-raised sm:text-5xl",
          box.open ? tone : "bg-surface-alt text-muted",
        )}
      >
        {box.glyph ?? text.glyph}
        {box.played === "done" && (
          <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-brand text-white sm:size-7">
            <Check className="size-3.5 sm:size-4" />
          </span>
        )}
      </span>
      <span className="line-clamp-2 font-heading text-small leading-snug font-bold text-ink sm:text-sm">{box.title}</span>
      <span className="-mt-1.5 text-[12px] leading-snug text-muted sm:text-small">
        {box.played === "done" ? text.played : box.played === "playing" ? text.playing : when}
      </span>
    </Link>
  );
}
