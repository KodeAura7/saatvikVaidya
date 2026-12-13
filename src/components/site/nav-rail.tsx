"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthSession } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { notificationsChanged } from "./notifications/notification-item";
import type { SectionCounts } from "@/lib/notifications";
import { navBadgeLabel, shell, siteNav, type SiteNavLink } from "@/content/shell";
import { V10Icon, type V10IconId } from "./v10-icons";

export type NavRailProps = {
  /** The nav links; defaults to the site nav. */
  links?: readonly SiteNavLink[];
  /** Unread notifications per link href, from the server (empty signed out). */
  badges?: SectionCounts;
  className?: string;
};

const pollMs = 60_000;

/** A stable empty value, so a missing `badges` prop never re-renders in a loop. */
export const noBadges: SectionCounts = {};

/**
 * Per-section unread counts: the server's first answer, then refreshed every
 * minute while the tab is visible, on focus, and whenever a notification is
 * read or marked read elsewhere on the page.
 */
export function useSectionBadges(
  initial: SectionCounts,
  signedIn: boolean,
): SectionCounts {
  const [counts, setCounts] = useState(initial);
  const [seen, setSeen] = useState(initial);
  // A new page load from the server brings fresh counts.
  if (seen !== initial) {
    setSeen(initial);
    setCounts(initial);
  }
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(
          "/api/notifications?filter=unread&limit=1",
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const result = (await response.json()) as {
          ok: boolean;
          sections?: SectionCounts;
        };
        if (alive && result.ok && result.sections) setCounts(result.sections);
      } catch {
        // Keep the counts we have.
      }
    };
    const timer = window.setInterval(refresh, pollMs);
    window.addEventListener("focus", refresh);
    window.addEventListener(notificationsChanged, refresh);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(notificationsChanged, refresh);
    };
  }, [signedIn]);
  return counts;
}

/** Is `href` the current page (or a page under it)? */
export function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const railIcons: Record<string, V10IconId> = {
  "/doctor-talk": "talk",
  "/courses": "book",
  "/launch": "leaf",
  "/products": "bag",
  "/partner": "shield",
  "/feedback": "heart",
};

/** The unread-count badge on a link (shared with the Practice desk). */
export function LinkBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <>
      <span aria-hidden data-testid="nav-badge" className="sx-count">
        {count > 99 ? "99+" : count}
      </span>
      <span className="sr-only">, {navBadgeLabel(count)}</span>
    </>
  );
}

/**
 * The main nav under the header bar, in the client's v10 markup
 * (`.sx-mainbar` / `.sx-mainnav`): six links, Dr. Talk solid green, the
 * current page solid orange. Its layout (one row, or three columns on
 * phones) comes from the v10 stylesheet.
 */
export function NavRail({
  links = siteNav,
  badges = noBadges,
  className,
}: NavRailProps) {
  const pathname = usePathname();
  const { data: session } = useAuthSession();
  const counts = useSectionBadges(badges, Boolean(session?.user));
  return (
    <div className={cn("sx-mainbar", className)}>
      <nav aria-label={shell.nav.label} className="sx-wrap sx-mainnav">
        {links.map((link) => {
          const current = isCurrent(pathname, link.href);
          const icon = railIcons[link.href];
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "sx-link",
                link.tone === "brand" && "sx-green",
                current && "is-selected",
              )}
            >
              {icon && <V10Icon id={icon} />}
              <span>{link.label}</span>
              {session?.user && <LinkBadge count={counts[link.href] ?? 0} />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
