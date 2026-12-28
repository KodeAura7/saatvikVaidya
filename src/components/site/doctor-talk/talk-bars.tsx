"use client";

import { threads as copy } from "@/content/threads";
import { useSiteModal } from "../site-modals";
import { feedTabs } from "@/lib/talk-feed";
import { DsLock, DsPeople, DsPhoto, DsPoll, DsVideo } from "./ds-icons";

/**
 * What a signed-out visitor sees where members get the composer and the
 * filters: the same panels, with every action opening sign-in.
 */
export function SignedOutBars() {
  const open = useSiteModal();
  const ask = (event: React.MouseEvent<HTMLButtonElement>) =>
    open("signUp", event.currentTarget);
  return (
    <>
      <section className="ds-compose ds-panel" aria-label={copy.v3.newPost}>
        <div className="ds-compose-main">
          <span className="ds-avatar">
            <DsPeople />
          </span>
          <div className="ds-compose-inner">
            <div className="ds-mini">
              <b>{copy.composer.label}</b>
            </div>
            <button type="button" className="ds-prompt" onClick={ask}>
              {copy.composer.prompt}
            </button>
          </div>
        </div>
        <div className="ds-compose-actions">
          {[
            { cls: "ds-mode-image", label: copy.composer.photoShort, Icon: DsPhoto },
            { cls: "ds-mode-video", label: copy.composer.linkShort, Icon: DsVideo },
            { cls: "ds-mode-poll", label: copy.composer.pollShort, Icon: DsPoll },
          ].map(({ cls, label, Icon }) => (
            <button
              key={cls}
              type="button"
              className={`ds-mode ${cls}`}
              aria-label={`${label} · ${copy.v3.signInNeeded}`}
              onClick={ask}
            >
              <Icon />
              {label}
              <small>
                <DsLock />
              </small>
            </button>
          ))}
        </div>
      </section>
      {/* Visitors read the newest public posts; every personal tab asks them to sign in. */}
      <nav className="tf-tabs ds-panel" aria-label={copy.feed.tabsLabel}>
        {feedTabs.map((tab) =>
          tab === "latest" ? (
            <button key={tab} type="button" className="ds-chip" aria-pressed="true">
              {copy.feed.tabs[tab]}
            </button>
          ) : (
            <button key={tab} type="button" className="ds-chip" aria-pressed="false" onClick={ask}>
              {copy.feed.tabs[tab]}
            </button>
          ),
        )}
      </nav>
    </>
  );
}
