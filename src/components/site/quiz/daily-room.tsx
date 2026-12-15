import Link from "next/link";
import { DailyGame, seal } from "@/components/site/quiz/daily-game";
import { quiz as copy } from "@/content/quiz";
import { signInPath } from "@/lib/auth-routes";
import type { DailyKind } from "@/lib/scratch";
import { getSession } from "@/server/auth/session";
import { getScratch } from "@/server/quiz/scratch";

const daily = copy.daily;

/** The page for one daily activity (Scratch & Win or Spin & Win): today's card for the signed-in user. */
export async function DailyRoom({ kind }: { kind: DailyKind }) {
  const session = await getSession();
  const view = await getScratch(session?.user.id ?? null, kind);
  const text = daily.scratch;
  const info = kind === "spin" ? daily.spin : daily.scratch;
  const signIn = kind === "spin" ? daily.spin.signIn : text.signIn;

  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <Link href="/quiz" className="lg-btn light">
          ← {daily.back}
        </Link>
      </div>
      <section className={`lg-bonus-room ${kind}`} aria-labelledby="lg-game-head">
        <div className="lg-bonus-room-head">
          <span className="lg-eyebrow">
            {daily.eyebrow} · {daily.free}
          </span>
          <h1 id="lg-game-head">{info.title}</h1>
          <p>{info.roomLead}</p>
        </div>
        <div className="lg-bonus-body">
          {view.state === "signed_out" && (
            <div className="lg-playmat">
              <span className="lg-bonus-art">{seal}</span>
              <h2>{signIn}</h2>
              <p>{text.signInNote}</p>
              <Link href={signInPath(`/quiz/${kind}`)} className="lg-btn primary">
                {signIn}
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
          {view.state === "playing" && <DailyGame kind={kind} view={view} />}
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
