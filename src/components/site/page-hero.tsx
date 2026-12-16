import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type PageHeroProps = {
  /** Gold uppercase eyebrow led by the green dot. */
  eyebrow: string;
  title: ReactNode;
  /** `p` when the page's h1 sits further down (e.g. the quiz title in its card). */
  titleAs?: "h1" | "p";
  description?: ReactNode;
  /** The "BUILT FOR PROFESSIONALS" side note: its small status line, title and text. */
  note?: { status: string; title: ReactNode; text?: ReactNode };
  className?: string;
  children?: ReactNode;
};

/**
 * Inner-page hero in the client's v10 commerce markup (`.co-hero`): forest
 * panel with a gold edge, small gold eyebrow, title and description. The v2
 * side note is no longer shown (v10 has none), so `note` is accepted but unused.
 */
export function PageHero({
  eyebrow,
  title,
  titleAs: Title = "h1",
  description,
  className,
  children,
}: PageHeroProps) {
  return (
    <section className={cn("shell pt-4 md:pt-6", className)}>
      <header className="co-hero page-hero">
        <span>{eyebrow}</span>
        <Title className="co-hero-title">{title}</Title>
        {description && <p>{description}</p>}
        {children}
      </header>
    </section>
  );
}
