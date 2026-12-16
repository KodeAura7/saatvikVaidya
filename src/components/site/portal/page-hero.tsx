import type { ReactNode } from "react";
import { LabelDot } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { portalPages, type PageHeroCopy } from "@/content/portal-pages";

/**
 * v2 inner-page hero (`.portal-hero`): dark green with the dotted texture and
 * ring, gold kicker, title, intro, and the "Built for professionals" side
 * note. Kept shorter than the home hero, so the side note only shows from
 * 820 px up (on phones it would stack under the text).
 */
export function PageHero({
  copy,
  tone = "dark",
}: {
  copy: PageHeroCopy;
  /** `gold` is the UI v3 light hero (Dr. Talk, Real Feedback). */
  tone?: "dark" | "gold";
}) {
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
          {!gold && <span aria-hidden className="absolute inset-0 bg-dots" />}
          <span
            aria-hidden
            className={cn(
              "absolute -top-32.5 -right-27.5 size-90 rounded-full border-[58px]",
              gold ? "border-brand/5" : "border-white/5",
            )}
          />
          <div className="relative flex items-end justify-between gap-9 max-md:flex-col max-md:items-start max-md:gap-6">
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "mb-2.5 flex items-center gap-2 text-label uppercase",
                  gold ? "text-brand-mid" : "text-gold-light",
                )}
              >
                <LabelDot onDark={!gold} />
                {copy.kicker}
              </p>
              <h1
                className={cn(
                  "mb-2.5 max-w-[860px] font-heading text-page-title",
                  gold ? "title-serif text-brand-dark" : "text-white",
                )}
              >
                {copy.title}
              </h1>
              <p
                className={cn(
                  "max-w-[690px] text-body max-sm:text-sm",
                  gold ? "text-ink/80" : "text-forest-ink",
                )}
              >
                {copy.description}
              </p>
            </div>
            <aside
              className={cn(
                "w-[260px] shrink-0 rounded-lg border p-4 max-md:hidden",
                gold
                  ? "border-brand/15 bg-white/60"
                  : "border-white/16 bg-white/9",
              )}
            >
              <p
                className={cn(
                  "mb-2 flex items-center gap-2 text-[11px] font-extrabold tracking-[0.1em] uppercase",
                  gold ? "text-brand-mid" : "text-gold-light",
                )}
              >
                <span
                  aria-hidden
                  className="size-1.75 shrink-0 rounded-full bg-brand-light ring-4 ring-brand-light/15"
                />
                {portalPages.builtFor}
              </p>
              <p
                className={cn(
                  "font-heading text-base font-extrabold",
                  gold ? "text-brand-dark" : "text-white",
                )}
              >
                {copy.sideTitle}
              </p>
              <p
                className={cn(
                  "mt-1.5 text-small",
                  gold ? "text-ink/80" : "text-forest-ink",
                )}
              >
                {copy.sideText}
              </p>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The cream page body under a PageHero (`.portal-shell`). */
export function PortalShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="bg-cream">
      <div
        className={cn(
          "shell pt-13.5 pb-24 max-md:pt-9.5 max-md:pb-19 max-sm:pt-7",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Portal section title: h2 and a short line, optional action on the right. */
export function PortalSectionTitle({
  id,
  title,
  text,
  action,
  className,
}: {
  id?: string;
  title: string;
  text?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-5.5 flex items-end justify-between gap-5 max-sm:flex-col max-sm:items-start max-sm:gap-2",
        className,
      )}
    >
      <div>
        <h2 id={id} className="text-h3 text-ink">
          {title}
        </h2>
        {text && <p className="mt-1.5 text-small text-muted">{text}</p>}
      </div>
      {action}
    </div>
  );
}

/** Pill tab / chip look (`.portal-tabs button`, `.course-filters button`). */
export function pillClasses(active: boolean, className?: string): string {
  return cn(
    "inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-[10px] border px-3.5 text-small font-extrabold whitespace-nowrap transition-colors",
    active
      ? "border-orange-strong bg-orange-strong text-white"
      : "border-line bg-surface text-muted hover:border-brand/40 hover:text-brand",
    className,
  );
}

/** White portal card (`.portal-card`). */
export const portalCardClasses =
  "rounded-xl border border-line bg-surface shadow-card max-sm:rounded-lg";
