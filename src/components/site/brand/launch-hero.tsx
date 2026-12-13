import type { ReactNode } from "react";
import { LabelDot } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

export type LaunchHeroProps = {
  kicker: string;
  title: ReactNode;
  line: ReactNode;
  /** The side note card; `aside` replaces its contents when given. */
  note?: { status: string; title: string; line: string };
  aside?: ReactNode;
  /** `gold` is the UI v3 light hero used on the Build Your Brand steps. */
  tone?: "dark" | "gold";
};

/**
 * The v2 inner-page hero (`.portal-hero`) for the Build Your Brand pages:
 * dark green with the dotted texture and ring, a gold kicker with an orange
 * bar, the title and line, and the "Built for professionals" side note. Kept
 * shorter than the home hero, so the side note only shows from 820 px up (a
 * page's own `aside` shows everywhere).
 */
export function LaunchHero({
  kicker,
  title,
  line,
  note,
  aside,
  tone = "dark",
}: LaunchHeroProps) {
  const gold = tone === "gold";
  return (
    <section className="pt-4 md:pt-6">
      <div className="shell">
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border-b-4 border-gold px-5 py-7 sm:px-8 md:px-10 md:py-9",
            gold
              ? "text-brand-dark bg-page-hero-gold"
              : "text-white bg-page-hero",
          )}
        >
          {!gold && <div aria-hidden className="absolute inset-0 bg-dots" />}
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute -top-32.5 -right-27.5 size-90 rounded-full border-[58px]",
              gold ? "border-brand/5" : "border-white/5",
            )}
          />
          <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between md:gap-9">
            <div className="min-w-0">
              <p
                className={cn(
                  "mb-2.5 flex items-center gap-2 font-heading text-label uppercase",
                  gold ? "text-brand-mid" : "text-gold-light",
                )}
              >
                <LabelDot onDark={!gold} />
                {kicker}
              </p>
              <h1
                className={cn(
                  "mb-2.5 font-heading text-page-title",
                  gold ? "text-brand-dark" : "text-white",
                )}
              >
                {title}
              </h1>
              <div
                className={cn(
                  "max-w-172.5 text-[15px] leading-[1.6] max-sm:text-sm",
                  gold ? "text-ink/80" : "text-forest-ink",
                )}
              >
                {line}
              </div>
            </div>
            {(aside || note) && (
              <aside
                className={cn(
                  "shrink-0 rounded-lg border p-4 md:w-62.5",
                  gold
                    ? "border-brand/15 bg-white/60"
                    : "border-white/16 bg-white/9",
                  // A page's own `aside` (e.g. the order status) stays on phones.
                  aside ? "w-full" : "hidden md:block",
                )}
              >
                {aside ??
                  (note && (
                    <>
                      <p
                        className={cn(
                          "mb-2 flex items-center gap-2 text-[10px] font-extrabold tracking-widest uppercase",
                          gold ? "text-brand-mid" : "text-gold-light",
                        )}
                      >
                        <span
                          aria-hidden
                          className="size-1.75 rounded-full bg-brand-light ring-5 ring-brand-light/15"
                        />
                        {note.status}
                      </p>
                      <p
                        className={cn(
                          "font-heading text-[15px] font-extrabold",
                          gold ? "text-brand-dark" : "text-white",
                        )}
                      >
                        {note.title}
                      </p>
                      <p
                        className={cn(
                          "mt-1.5 text-xs leading-normal",
                          gold ? "text-ink/80" : "text-forest-ink",
                        )}
                      >
                        {note.line}
                      </p>
                    </>
                  ))}
              </aside>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
