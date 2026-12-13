"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardPlus,
  Coins,
  Stethoscope,
  Star,
  Truck,
  PackageCheck,
  type LucideIcon,
} from "lucide-react";
import { useAuthSession } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import type { SectionCounts } from "@/lib/notifications";
import { deskNav, navBadgeLabel, shell } from "@/content/shell";
import { useSectionBadges } from "./nav-rail";

const icons: Record<string, LucideIcon> = {
  "/coins": Coins,
  "#patient-orders": ClipboardPlus,
  "#dr-tool": Stethoscope,
  "/quiz": Star,
  "/orders": PackageCheck,
  "/track": Truck,
};

const pill =
  "inline-flex h-8.5 items-center gap-1.5 rounded-sm border border-transparent px-3 text-xs font-bold whitespace-nowrap transition";

/**
 * The "Practice desk" row under the main nav (UI v3, client's v10 mockup),
 * 560 px and up. Phones use the bottom dock for the same pages. Items that
 * are not built yet (Patient Orders, Dr. Tool) show a "Soon" tag and are not
 * links.
 */
export function PracticeDesk({
  badges = {},
  className,
}: {
  /** Unread notifications per link href, from the server (empty signed out). */
  badges?: SectionCounts;
  className?: string;
}) {
  const pathname = usePathname();
  const { data: session } = useAuthSession();
  const counts = useSectionBadges(badges, Boolean(session?.user));
  return (
    <nav
      aria-label={shell.nav.deskLabel}
      className={cn("border-t border-ink/6 bg-paper max-sm:hidden", className)}
    >
      <div className="scrollbar-none overflow-x-auto md:shell">
        <ul className="flex h-11 w-max min-w-full items-center gap-1.5 px-3.75 md:px-0">
          <li
            aria-hidden
            className="pr-2 text-label text-muted uppercase max-md:hidden"
          >
            {shell.nav.deskTitle}
          </li>
          {deskNav.map((link) => {
            const Icon = icons[link.href];
            const body = (
              <>
                {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
                {link.label}
              </>
            );
            if (link.soon) {
              return (
                <li key={link.href}>
                  <span
                    aria-disabled="true"
                    className={cn(pill, "cursor-default text-muted")}
                  >
                    {body}
                    <span className="rounded-sm bg-gold-soft px-1.5 py-0.5 text-[11px] leading-none font-extrabold text-gold-ink">
                      {shell.nav.soon}
                    </span>
                  </span>
                </li>
              );
            }
            const unread = session?.user ? (counts[link.href] ?? 0) : 0;
            const current =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    pill,
                    current
                      ? "bg-orange-strong text-white"
                      : "text-brand hover:bg-brand-soft",
                  )}
                >
                  {body}
                  {unread > 0 && (
                    <>
                      <span
                        aria-hidden
                        data-testid="nav-badge"
                        className="grid h-4 min-w-4 place-items-center rounded-full bg-orange-strong px-1 text-[10px] leading-none font-extrabold text-white"
                      >
                        {unread > 99 ? "99+" : unread}
                      </span>
                      <span className="sr-only">
                        , {navBadgeLabel(unread)}
                      </span>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
