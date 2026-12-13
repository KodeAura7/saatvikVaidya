"use client";

import { useRef, useState, type ReactElement } from "react";
import { portalPages } from "@/content/portal-pages";
import { telHref } from "@/lib/phone";

const text = portalPages.partner.v3;
type TrackKey = (typeof text.tracks)[number]["key"];

/** The three track icons, paths copied from the client's v10 partner page. */
const paths: Record<TrackKey, string> = {
  centre: "M3 21h18M5 21V7l7-4 7 4v14m-10 0v-5h6v5m-5-10h4m-2-2v4",
  distribution:
    "M3 6h12v11H3zm12 5h4l3 4v2h-7M5 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0m11 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  educator: "m2 9 10-5 10 5-10 5-10-5zm4 3v5c4 3 8 3 12 0v-5m4-3v7",
};

function Icon({ track }: { track: TrackKey }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[track]} />
    </svg>
  );
}

/**
 * Partner & Grow in the client's v10 markup (`.pg9-*`): three partnership
 * tracks, a sub-choice for each, the support and terms, and what happens
 * next. Online enquiries are not open yet, so the enquiry button shows how to
 * reach the team by phone.
 */
export function PartnerExplorer({ phone }: { phone: string }) {
  const [view, setView] = useState<"explore" | "mine">("explore");
  const [active, setActive] = useState<TrackKey>("centre");
  const [choices, setChoices] = useState<Partial<Record<TrackKey, string>>>({});
  const [opened, setOpened] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLElement>(null);

  const track = text.tracks.find((t) => t.key === active) ?? text.tracks[0];
  const choice =
    track.options.find((o) => o.key === choices[active]) ?? track.options[0];

  const focusOn = (el: HTMLElement | null) => {
    if (!el) return;
    requestAnimationFrame(() => {
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "nearest" });
    });
  };

  return (
    <div className="pg9">
      <div className="pg9-wrap">
        <div className="pg9-intro">
          <p className="pg9-kicker">{text.kicker}</p>
          <h1>{text.title}</h1>
          <p>{text.intro}</p>
        </div>
        <nav className="pg9-nav" aria-label={text.navLabel}>
          <button type="button" aria-pressed={view === "explore"} onClick={() => setView("explore")}>
            {text.explore}
          </button>
          <button type="button" aria-pressed={view === "mine"} onClick={() => setView("mine")}>
            {text.mine}
          </button>
        </nav>

        {view === "mine" ? (
          <section className="pg9-detail">
            <h2>{text.mineTitle}</h2>
            <p>{text.mineEmpty}</p>
            <button type="button" className="pg9-small" onClick={() => setView("explore")}>
              {text.explore}
            </button>
          </section>
        ) : (
          <>
            <div className="pg9-options" role="group" aria-label={text.chooseLabel}>
              {text.tracks.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`pg9-choice ${t.key}`}
                  aria-pressed={active === t.key}
                  onClick={() => {
                    setActive(t.key);
                    setOpened(false);
                    focusOn(details.current);
                  }}
                >
                  <span className="pg9-icon">
                    <Icon track={t.key} />
                  </span>
                  <span className="pg9-option-text">
                    <small>{t.tag}</small>
                    <strong>{t.title}</strong>
                    <span>{t.desc}</span>
                  </span>
                </button>
              ))}
            </div>

            <div className="pg9-detail" id="pg9-details" ref={details}>
              <div className="pg9-detail-head">
                <span className={`pg9-icon ${active}`}>
                  <Icon track={active} />
                </span>
                <div>
                  <small>{track.tag}</small>
                  <h2>{track.title}</h2>
                </div>
              </div>
              <h3>{track.question}</h3>
              <div className="pg9-subs">
                {track.options.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={choice.key === option.key}
                    onClick={() => setChoices((c) => ({ ...c, [active]: option.key }))}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="pg9-specific">{choice.text}</p>
              <div className="pg9-cols">
                <section>
                  <h3>{text.support}</h3>
                  <ul>
                    {track.benefits.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </section>
                <section className="pg9-terms">
                  <h3>{text.fees}</h3>
                  <p>{track.term}</p>
                </section>
              </div>
              <p className="pg9-next">
                <strong>{text.nextLabel}</strong>
                {text.next}
              </p>
              {!opened && (
                <button
                  type="button"
                  className="pg9-primary"
                  onClick={() => {
                    setOpened(true);
                    focusOn(form.current);
                  }}
                >
                  {track.cta}
                </button>
              )}
            </div>

            {opened && (
              <section className="pg9-detail pg9-form" id="pg9-form" ref={form}>
                <small>
                  {track.title} · {choice.label}
                </small>
                <h2>{text.soonTitle}</h2>
                <p>{text.soonText(phone)}</p>
                <a className="pg9-primary" href={telHref(phone)}>
                  {text.call(phone)}
                </a>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
