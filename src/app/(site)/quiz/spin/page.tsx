import type { Metadata } from "next";
import Link from "next/link";
import { quiz as copy } from "@/content/quiz";

export const metadata: Metadata = { title: copy.daily.spin.metaTitle };

const daily = copy.daily;
const text = daily.spin;

/** Spin & Win: shown as coming soon until its rules are agreed. */
export default function SpinPage() {
  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <Link href="/quiz" className="lg-btn light">
          ← {daily.back}
        </Link>
      </div>
      <section className="lg-bonus-room spin" aria-labelledby="lg-game-head">
        <div className="lg-bonus-room-head">
          <span className="lg-eyebrow">
            {daily.eyebrow} · {daily.free}
          </span>
          <h1 id="lg-game-head">{text.title}</h1>
          <p>{text.blurb}</p>
        </div>
        <div className="lg-bonus-body">
          <div className="lg-playmat">
            <h2>{text.soon}</h2>
            <p>{text.soonNote}</p>
            <Link href="/quiz/scratch" className="lg-btn primary">
              {text.toScratch}
            </Link>
          </div>
        </div>
      </section>
    </section>
  );
}
