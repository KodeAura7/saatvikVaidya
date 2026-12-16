"use client";

import { cn } from "@/lib/cn";
import type { SectionCounts } from "@/lib/notifications";
import { shell } from "@/content/shell";
import { noBadges } from "./nav-rail";
import { DeskLinks } from "./practice-desk";

/**
 * The phone bottom bar (under 760 px), the client's v10 `.sx-dock`: the same
 * five Practice desk links as the desk row. Its position, spacing and safe
 * area handling come from the v10 stylesheet; it is hidden on wider screens.
 */
export function MobileDock({
  badges = noBadges,
  className,
}: {
  badges?: SectionCounts;
  className?: string;
}) {
  return (
    <nav aria-label={shell.dock.label} className={cn("sx-dock", className)}>
      <DeskLinks badges={badges} />
    </nav>
  );
}
