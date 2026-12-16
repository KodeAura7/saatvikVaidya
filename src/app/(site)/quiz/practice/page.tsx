import type { Metadata } from "next";
import Link from "next/link";
import { PracticePlayer } from "@/components/site/quiz/practice-player";
import { quiz as copy } from "@/content/quiz";
import { listPracticeQuestions } from "@/server/quiz/view";

export const metadata: Metadata = { title: copy.practice.metaTitle };
export const dynamic = "force-dynamic";

const text = copy.practice;

/** The free, untimed warm-up. Open to guests; the questions come from rounds that have finished. */
export default async function PracticePage() {
  const questions = await listPracticeQuestions();
  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <span className="lg-eyebrow">{copy.v3.eyebrow}</span>
      </div>
      {questions.length === 0 ? (
        <section className="lg-practice">
          <h1>{text.none}</h1>
          <p>{text.noneLead}</p>
          <div className="lg-actions">
            <Link href="/quiz/scratch" className="lg-btn primary">
              {text.noneCta}
            </Link>
            <Link href="/quiz" className="lg-btn light">
              {text.exit}
            </Link>
          </div>
        </section>
      ) : (
        <PracticePlayer questions={questions} />
      )}
    </section>
  );
}
