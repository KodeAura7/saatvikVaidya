import type { Metadata } from "next";
import Link from "next/link";
import { portalPages } from "@/content/portal-pages";
import { telHref } from "@/lib/phone";
import { getSetting } from "@/server/content/settings";

const copy = portalPages.why;
const text = copy.v3;

export const metadata: Metadata = { title: text.title };

const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.65,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/** Card icons, paths copied from the client's v10 About page. */
const cardIcons: Record<string, string> = {
  community: "M3 4h18v13H9l-6 4zM7 9h10m-10 4h6",
  education: "M3 4c4-1 6 0 9 2 3-2 6-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2zm9 2v14",
  supply: "m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10m-5-16 9 4",
};

const Arrow = () => (
  <svg {...svgProps}>
    <path d="M4 12h15m-6-6 6 6-6 6" />
  </svg>
);

/**
 * About Saatvik, in the client's v10 look (`.ss-*`): the intro band, the three
 * ways to use the platform, the member guide and the help desk.
 */
export default async function WhySaatvikPage() {
  const phone = await getSetting("contact.phone");
  return (
    <div className="ss-surface">
      <div className="ss-wrap container">
        <header className="ss-head">
          <div className="ss-head-copy">
            <div className="ss-kicker">
              <i />
              {text.kicker}
            </div>
            <h1>{text.title}</h1>
            <p>{text.intro}</p>
          </div>
          <div className="ss-head-right">
            <svg className="ss-botany" viewBox="0 0 300 184" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
              <g strokeWidth="1.35">
                <path d="M48 192C98 162 152 130 198 62c15-22 28-45 49-63M115 149c-10-24-10-57 2-81 11 25 13 53-2 81Zm22-15c4-31 30-52 55-59-9 24-29 47-55 59ZM169 102c-13-25-7-57 4-75 8 23 10 48-4 75ZM194 69c13-24 38-39 65-38-17 20-37 35-65 38ZM210 45c-4-19 0-44 13-60 5 20 0 42-13 60ZM84 169c18-25 49-32 72-30-20 21-47 31-72 30Z" />
              </g>
              <g opacity=".48">
                <circle cx="220" cy="114" r="76" />
                <circle cx="220" cy="114" r="85" />
                <circle cx="220" cy="114" r="94" />
              </g>
            </svg>
            <span className="ss-head-icon">
              <svg {...svgProps}>
                <path d="M4 19C2 7 12 3 21 3c0 9-5 17-13 15M3 21l12-12" />
              </svg>
            </span>
          </div>
          <span className="ss-lang" lang="hi" aria-disabled="true" title={text.hindiSoon}>
            {text.hindi}
          </span>
        </header>

        <div className="ss-section-heading">
          <span className="ss-over">{text.sectionOver}</span>
          <h2>{text.sectionTitle}</h2>
        </div>
        <div className="ss-grid">
          {text.cards.map((card) => (
            <article key={card.key} className="ss-card">
              <span className="ss-icon">
                <svg {...svgProps}>
                  <path d={cardIcons[card.key]} />
                </svg>
              </span>
              <span className="ss-over">{card.over}</span>
              <h2>{card.title}</h2>
              <p>{card.text}</p>
              <Link className="ss-button" href={card.href}>
                {card.cta}
                <Arrow />
              </Link>
            </article>
          ))}
        </div>

        <div className="ss-split">
          <section className="ss-panel">
            <div className="ss-panel-title">
              <span className="ss-over">{text.guideOver}</span>
              <h2>{text.guideTitle}</h2>
            </div>
            {text.faqs.map((faq) => (
              <details key={faq.q} className="ss-faq">
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </section>
          <aside className="ss-panel warm">
            <div className="ss-panel-title">
              <span className="ss-over">{text.helpOver}</span>
              <h2>{text.helpTitle}</h2>
              <p>{text.helpText}</p>
            </div>
            <a className="ss-button primary" href={telHref(phone)}>
              {phone}
              <Arrow />
            </a>
          </aside>
        </div>
      </div>
    </div>
  );
}
