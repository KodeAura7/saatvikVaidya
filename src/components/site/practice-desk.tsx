"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthSession } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import type { SectionCounts } from "@/lib/notifications";
import { deskNav, shell } from "@/content/shell";
import { isCurrent, LinkBadge, noBadges, useSectionBadges } from "./nav-rail";
import { V10Icon, type V10IconId } from "./v10-icons";

const icons: Record<string, V10IconId> = {
  "/coins": "coins",
  "/patient-orders": "patient",
  "/dr-tool": "clinic",
  "/quiz": "star",
  "/orders": "truck",
};

/**
 * The Practice desk links, in the client's v10 markup. Used by the desk row
 * under the main nav and by the phone dock, which differ only in the
 * wrapper. Items that are not built yet (Patient Orders, Dr. Tool) show a
 * "Soon" tag and are not links.
 */
export function DeskLinks({ badges = noBadges }: { badges?: SectionCounts }) {
  const pathname = usePathname();
  const { data: session } = useAuthSession();
  const counts = useSectionBadges(badges, Boolean(session?.user));
  return (
    <>
      {deskNav.map((link) => {
        const icon = icons[link.href];
        const inner = (
          <>
            {icon && <V10Icon id={icon} />}
            <span>{link.label}</span>
          </>
        );
        if (link.soon) {
          return (
            <span
              key={link.href}
              aria-disabled="true"
              className={cn("sx-link", link.href === "#dr-tool" && "sx-green")}
            >
              {inner}
              <span className="sx-soon">{shell.nav.soon}</span>
            </span>
          );
        }
        const current = isCurrent(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "sx-link",
              link.href === "/dr-tool" && !current && "sx-green",
              current && "is-selected",
            )}
          >
            {inner}
            {session?.user && <LinkBadge count={counts[link.href] ?? 0} />}
          </Link>
        );
      })}
    </>
  );
}

/** The "Practice desk" row under the main nav (hidden under 760 px, where the dock takes over). */
export function PracticeDesk({
  badges = noBadges,
  className,
}: {
  /** Unread notifications per link href, from the server (empty signed out). */
  badges?: SectionCounts;
  className?: string;
}) {
  return (
    <div className={cn("sx-workbar", className)}>
      <nav aria-label={shell.nav.deskLabel} className="sx-wrap sx-worknav">
        <strong>{shell.nav.deskTitle}</strong>
        <DeskLinks badges={badges} />
      </nav>
    </div>
  );
}
