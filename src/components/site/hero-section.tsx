import Link from "next/link";
import { homeV3 } from "@/content/home";

const text = homeV3.hero;

/**
 * The home cover, in the client's v10 markup (`.sx-cover`) so the v10
 * stylesheet gives the exact gradient, type and layout. Dr. Tool is not
 * built yet, so its button is shown but inactive.
 */
export function HeroSection({ isSignedIn }: { isSignedIn: boolean }) {
  void isSignedIn;
  return (
    <section id="top" className="sx-cover" aria-labelledby="sx-home-title">
      <div className="sx-cover-copy">
        <span className="sx-eyebrow">{text.eyebrow}</span>
        <h1 id="sx-home-title">
          {text.titleLine1}
          <br />
          {text.titleLine2} <em>{text.emphasis}</em>
        </h1>
        <p>{text.body}</p>
        <div className="sx-cta">
          <Link className="sx-button" href="/doctor-talk">
            {text.primary}
          </Link>
          <span
            className="sx-button sx-outline"
            aria-disabled="true"
            title={text.secondarySoon}
          >
            {text.secondary}
          </span>
        </div>
      </div>
      <figure className="sx-cover-photo">
        <svg
          className="sx-cover-art"
          role="img"
          aria-label={text.photoAlt}
          viewBox="0 530 1254 465"
          width="1254"
          height="465"
          overflow="hidden"
          preserveAspectRatio="xMidYMid meet"
        >
          <image
            width="1254"
            height="1254"
            href="/media/home/community-campaign.webp"
          />
        </svg>
        <figcaption>
          <span>{text.captionLabel}</span>
          <b>{text.captionLine}</b>
        </figcaption>
      </figure>
    </section>
  );
}
