import type { ReactNode } from "react";
import Link from "next/link";
import { brand as copy } from "@/content/brand";
import { LangToggle } from "@/components/site/lang-toggle";
import { cn } from "@/lib/cn";

/** The v2 page: hero, then the steps bar and the step on the cream body. */
export function LaunchFrame({
  step,
  cartCount = 0,
  compact = false,
  children,
}: {
  step: number;
  cartCount?: number;
  /** A product page: only the small "Build your brand" line, no hero or steps (as v10). */
  compact?: boolean;
  children: ReactNode;
}) {
  const hero = copy.launch.hero;
  return (
    <div className="svs svs-build" lang="en">
      <div className="svs-wrap">
        {compact ? (
          <span className="svs-kicker">
            <i />
            {copy.launch.hero.title}
          </span>
        ) : (
          <header className="svs-head">
            <svg className="svs-flower" viewBox="0 0 140 140" aria-hidden>
              <g fill="none" stroke="currentColor" strokeWidth="1.25">
                {Array.from({ length: 16 }, (_, n) => (
                  <path key={n} transform={`rotate(${n * 22.5} 70 70)`} d="M70 16Q86 36 70 54Q54 36 70 16ZM70 3Q81 20 78 30" />
                ))}
                <circle cx="70" cy="70" r="16" />
                <circle cx="70" cy="70" r="12" />
              </g>
            </svg>
            <div className="svs-intro">
              <span className="svs-kicker">
                <i />
                {hero.kicker}
              </span>
              <h1>{hero.title}</h1>
              <p>{hero.line}</p>
            </div>
            <div className="svs-herotools">
              <LangToggle hero />
              <Link href="/launch?step=2" className="svs-btn svs-cart svs-hero-cart" aria-label={copy.launch.cartLabel(cartCount)}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2" />
                </svg>
                {copy.launch.cartWord} <span className="svs-num">{cartCount}</span>
              </Link>
            </div>
          </header>
        )}
        <ol className="co-steps" aria-label={copy.launch.stepsLabel}>
          {copy.launch.steps.map((label, index) => (
            <li
              key={label}
              aria-current={index === step - 1 ? "step" : undefined}
              data-state={index < step - 1 ? "completed" : index === step - 1 ? "active" : "pending"}
            >
              <b>{index < step - 1 ? "✓" : String(index + 1).padStart(2, "0")}</b>
              <div>
                <strong>{label}</strong>
                <small>{copy.launch.stepDetails[index]}</small>
              </div>
            </li>
          ))}
        </ol>
        {step > 1 && <p className="svs-verifynote">{copy.launch.discountNote}</p>}
        <section aria-labelledby="launch-step-title">
          <p className="sr-only">{copy.launch.stepOf(step, copy.launch.steps.length)}</p>
          {children}
        </section>
      </div>
    </div>
  );
}

export function StepHeading({
  title,
  line,
  hidden = false,
}: {
  title: string;
  line: string;
  /** Kept for screen readers only (the steps bar already says it). */
  hidden?: boolean;
}) {
  return (
    <div className={cn(hidden && "sr-only")}>
      <h2 id="launch-step-title" className="text-h3 text-ink">
        {title}
      </h2>
      <p className="mt-1.5 max-w-2xl text-body text-muted">{line}</p>
    </div>
  );
}
