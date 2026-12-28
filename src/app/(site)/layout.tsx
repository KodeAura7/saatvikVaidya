import type { ReactNode } from "react";
import { AnnouncementBar } from "@/components/site/announcement-bar";
import { EmailVerifyBanner } from "@/components/site/email-verify-banner";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { HindiLayer } from "@/components/site/hindi-layer";
import { MaintenancePage } from "@/components/site/maintenance-page";
import { MobileDock } from "@/components/site/mobile-dock";
import { PageViewTracker } from "@/components/site/page-view-tracker";
import { SiteModalsProvider } from "@/components/site/site-modals";
import { VerifyBanner } from "@/components/site/verify-banner";
import { V10Sprite } from "@/components/site/v10-icons";
import { SkipLink } from "@/components/site/skip-link";
import { getSetting } from "@/server/content/settings";
import { getSignUpUserTypes } from "@/server/content/user-types";
import { isComingSoon, isDevOtpVisible } from "@/server/env";
import { isPlaceholderEmail } from "@/server/auth/placeholder-email";
import { getSession } from "@/server/auth/session";
import { cartCount } from "@/server/cart/cart";
import { currentCartOwner } from "@/server/cart/request";
import { readUnverifiedState } from "@/server/verification/documents";
import { unreadBySection, unreadCount } from "@/server/notifications/notifications";
import { LiveFilters } from "@/components/site/live-filters";

// Every public page: skip link, header with nav rail, footer, and the dock on
// phones. The /design showcase sits outside this group on purpose.
export default async function SiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [
    phone,
    popularSearches,
    tagline,
    userTypes,
    session,
    bagCount,
    maintenance,
    announcement,
  ] = await Promise.all([
    getSetting("contact.phone"),
    getSetting("search.popular"),
    getSetting("footer.tagline"),
    getSignUpUserTypes(),
    getSession(),
    currentCartOwner().then(cartCount),
    getSetting("site.maintenance"),
    getSetting("site.announcement"),
  ]);
  // Maintenance mode: everyone but signed-in admins gets the branded page.
  // Sign-in stays open (the modal, and /api/auth, which isn't under this
  // layout) so an admin can come in.
  if (maintenance.enabled && session?.user.role !== "admin") {
    return (
      <SiteModalsProvider
        phone={phone}
        userTypes={userTypes}
        devShowOtp={isDevOtpVisible()}
      >
        <MaintenancePage message={maintenance.message} phone={phone} comingSoon={isComingSoon()} />
      </SiteModalsProvider>
    );
  }
  const [notificationCount, sectionBadges] = session
    ? await Promise.all([unreadCount(session.user.id), unreadBySection(session.user.id)])
    : [0, {}];
  // Professionals who aren't verified yet are nudged to verify (not admins).
  const unverified =
    session && session.user.role !== "admin"
      ? await readUnverifiedState(session.user.id)
      : null;
  // Members whose email isn't confirmed yet get a reminder with "Resend
  // link". It blocks nothing. Phone-only accounts have no real email.
  const unverifiedEmail =
    session &&
    session.user.role !== "admin" &&
    !session.user.emailVerified &&
    !isPlaceholderEmail(session.user.email)
      ? session.user.email
      : null;
  // The bar above the header: only the admin's announcement, when it's on.
  // (UI v3: the client's v10 header has no default coins bar.)
  const bar =
    announcement.enabled && announcement.text
      ? { text: announcement.text, href: announcement.href }
      : null;

  const coinRules = await getSetting("coins.rules");
  return (
    <SiteModalsProvider
      phone={phone}
      userTypes={userTypes}
      profileOfferCoins={coinRules.enabled && coinRules.detailsReward > 0 ? coinRules.detailsReward : null}
      // Always false in a production build (pages are prerendered with
      // NODE_ENV=production); on `pnpm dev` it follows DEV_SHOW_OTP.
      devShowOtp={isDevOtpVisible()}
    >
      {/* UI v3: marks the normal site shell so globals.css can apply the v10 system fonts. */}
      <span data-site-shell hidden />
      <V10Sprite />
      <HindiLayer />
      <SkipLink />
      {/* Traffic: counts page views (admins and the maintenance page aren't counted). */}
      <PageViewTracker />
      {bar && <AnnouncementBar {...bar} />}
      <Header
        popularSearches={popularSearches}
        bagCount={bagCount}
        notificationCount={notificationCount}
        sectionBadges={sectionBadges}
      />
      {unverifiedEmail && <EmailVerifyBanner email={unverifiedEmail} />}
      {unverified && <VerifyBanner state={unverified} />}
      <LiveFilters />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer tagline={tagline} phone={phone} />
      <MobileDock badges={sectionBadges} />
    </SiteModalsProvider>
  );
}
