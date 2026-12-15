import type { Metadata } from "next";
import Link from "next/link";
import { ScratchGame, seal } from "@/components/site/quiz/scratch-game";
import { quiz as copy } from "@/content/quiz";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import { getScratch } from "@/server/quiz/scratch";

export const metadata: Metadata = { title: copy.daily.scratch.metaTitle };

const daily = copy.daily;
const text = daily.scratch;

/** Scratch & Win: today's card, one question from a quiz the player has finished. */
export default async function ScratchPage() {
  const session = await getSession();
  const view = await getScratch(session?.user.id ?? null);

  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <Link href="/quiz" className="lg-btn light">
          ← {daily.back}
        </Link>
      </div>
      <section className="lg-bonus-room scratch" aria-labelledby="lg-game-head">
        <div className="lg-bonus-room-head">
          <span className="lg-eyebrow">
            {daily.eyebrow} · {daily.free}
          </span>
          <h1 id="lg-game-head">{text.title}</h1>
          <p>{text.roomLead}</p>
        </div>
        <div className="lg-bonus-body">
          {view.state === "signed_out" && (
            <div className="lg-playmat">
              <span className="lg-bonus-art">{seal}</span>
              <h2>{text.signIn}</h2>
              <p>{text.signInNote}</p>
              <Link href={signInPath("/quiz/scratch")} className="lg-btn primary">
                {text.signIn}
              </Link>
            </div>
          )}
          {view.state === "locked" && (
            <div className="lg-playmat">
              <span className="lg-bonus-art">{seal}</span>
              <h2>{text.locked}</h2>
              <p>{text.lockedNote}</p>
              <Link href="/quiz#quizzes" className="lg-btn primary">
                {text.lockedCta}
              </Link>
            </div>
          )}
          {view.state === "playing" && <ScratchGame view={view} />}
          {view.state === "over" && (
            <div className="lg-earned" data-testid="scratch-over">
              <span className="lg-bonus-art">{seal}</span>
              <h2>{view.solved ? (view.coins > 0 ? text.won(view.coins) : text.wonNoCoins) : text.lost}</h2>
              <p>
                <strong>{view.question.prompt}</strong>
              </p>
              <p>{text.correctIs(view.correctText)}</p>
              {view.question.explanation && <p>{view.question.explanation}</p>}
              <p className="lg-small">{text.comeBack}</p>
              <Link href="/coins" className="lg-btn light">
                {text.myCoins}
              </Link>
            </div>
          )}
        </div>
      </section>
    </section>
  );
}
