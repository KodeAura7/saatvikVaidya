"use client";

import { Phone } from "lucide-react";
import Link from "next/link";
import { SiteModalButton } from "@/components/site/site-modals";
import { V10Icon, type V10IconId } from "@/components/site/v10-icons";
import { account } from "@/content/account";
import { useRefreshOnSignIn } from "./use-refresh-on-sign-in";
import { signInPath } from "@/lib/auth-routes";
import { telHref } from "@/lib/phone";

const copy = account.guest;

/**
 * The "You" page for a visitor who isn't signed in, in the client's v10
 * markup: the profile band, a sign-in panel, a mobile sign-in panel and the
 * shortcuts. Once the sign-in modal succeeds the page refreshes into the real
 * account.
 */
export function GuestAccount({ phone }: { phone: string }) {
  useRefreshOnSignIn();

  return (
    <>
      <div className="sx-desk-intro">
        <div className="sx-wrap">
          <span className="sx-eyebrow">{account.band.eyebrow}</span>
          <h1 className="sx-desk-title">{copy.title}</h1>
          <p>{account.band.intro}</p>
        </div>
      </div>
      <div className="sx-wrap sx-desk">
        <div className="sx-desk-grid">
          <section className="sx-desk-panel sv8-profile-access" aria-labelledby="guest-workspace">
            <span className="sx-eyebrow">{copy.workspace.eyebrow}</span>
            <h2 id="guest-workspace">{copy.workspace.title}</h2>
            <p>{copy.workspace.body}</p>
            <SiteModalButton modal="signIn" className="sx-button">
              {copy.workspace.cta}
            </SiteModalButton>
          </section>
          <section className="sx-desk-panel sx-wallet" aria-labelledby="guest-mobile">
            <span className="sx-eyebrow">{copy.mobile.eyebrow}</span>
            <h2 id="guest-mobile">{copy.mobile.title}</h2>
            <p>{copy.mobile.body}</p>
            <SiteModalButton modal="signIn" className="sx-button">
              {copy.mobile.cta}
            </SiteModalButton>
          </section>
          <section className="sx-desk-panel" aria-labelledby="guest-shortcuts">
            <span className="sx-eyebrow">{copy.shortcutsEyebrow}</span>
            <h2 id="guest-shortcuts">{copy.shortcutsTitle}</h2>
            <nav className="sx-profile-links" aria-label={copy.shortcutsTitle}>
              {copy.shortcuts.map((item) => (
                <Link
                  key={item.href}
                  className="sv-side-item"
                  href={"signIn" in item && item.signIn ? signInPath(item.href) : item.href}
                >
                  <span className="sv-side-icon" data-side-tone={item.tone} aria-hidden="true">
                    <V10Icon id={item.icon as V10IconId} />
                  </span>
                  <span className="sv-side-label">{item.label}</span>
                </Link>
              ))}
            </nav>
          </section>
          <section className="sx-desk-panel" aria-labelledby="guest-help">
            <span className="sx-eyebrow">{copy.helpEyebrow}</span>
            <h2 id="guest-help">{copy.helpTitle}</h2>
            <p>
              <SiteModalButton modal="trackOrder" className="sx-inline">
                {copy.trackOrder}
              </SiteModalButton>
            </p>
            <p>
              <a href={telHref(phone)} className="sx-inline">
                <Phone aria-hidden className="inline size-4" /> {copy.call(phone)}
              </a>
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
