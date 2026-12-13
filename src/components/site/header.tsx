import Image from "next/image";
import Link from "next/link";
import type { SectionCounts } from "@/lib/notifications";
import { cn } from "@/lib/cn";
import { shell, type SiteNavLink } from "@/content/shell";
import { HeaderSearch } from "./header-search";
import { NavRail } from "./nav-rail";
import { PracticeDesk } from "./practice-desk";
import { NotificationBell } from "./notifications/notification-bell";
import { ProfileMenu } from "./profile-menu";
import { V10Icon } from "./v10-icons";
import logo from "../../../public/media/home/empowering-doctors.webp";

export type HeaderProps = {
  popularSearches: readonly string[];
  /** The main nav's links; defaults to the site nav. */
  navLinks?: readonly SiteNavLink[];
  bagCount: number;
  /** Unread notifications of the signed-in user, for the bell (0 signed out). */
  notificationCount?: number;
  /** Unread notifications per nav link, for the badges. */
  sectionBadges?: SectionCounts;
  className?: string;
};

/**
 * The site header, built from the client's v10 markup and stylesheet
 * (`src/styles/v10-shell.css`): logo, search, the Hindi / Updates / Cart /
 * You utilities, the main nav and the Practice desk row. It sticks to the
 * top of the page.
 */
export function Header({
  popularSearches,
  navLinks,
  bagCount,
  notificationCount = 0,
  sectionBadges,
  className,
}: HeaderProps) {
  return (
    <div id="sv-mast" className={cn(className)}>
      <header className="sx-header">
        <div className="sx-head sx-wrap">
          <Link
            href="/"
            className="sx-brand"
            aria-label={shell.brand.homeLabel}
            // A logotype, which WCAG 1.4.3 exempts from contrast minimums;
            // accessibility tests skip [data-logo] for that reason.
            data-logo=""
          >
            <span className="sx-logo">
              <Image
                src={logo}
                alt=""
                priority
                sizes="150px"
                width={1254}
                height={1254}
              />
            </span>
          </Link>
          <HeaderSearch popularSearches={popularSearches} />
          <div className="sx-utils">
            <span
              className="sx-lang"
              lang="hi"
              aria-disabled="true"
              title={shell.nav.hindiSoon}
            >
              {shell.nav.hindi}
            </span>
            <NotificationBell initialUnread={notificationCount} />
            <Link
              href="/cart"
              aria-label={shell.header.bag(bagCount)}
              className="sx-link"
            >
              <V10Icon id="bag" />
              <span aria-hidden>{shell.header.cartShort}</span>
              {bagCount > 0 && (
                <span aria-hidden className="sx-count">
                  {bagCount}
                </span>
              )}
            </Link>
            <ProfileMenu />
          </div>
        </div>
        <NavRail links={navLinks} badges={sectionBadges} />
        <PracticeDesk badges={sectionBadges} />
      </header>
    </div>
  );
}
