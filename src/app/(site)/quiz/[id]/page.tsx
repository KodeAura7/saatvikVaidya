import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuizChallenge } from "@/components/site/quiz/quiz-challenge";
import { RoundBoard } from "@/components/site/quiz/round-board";
import { quiz as copy } from "@/content/quiz";
import { getSession } from "@/server/auth/session";
import { getSetting } from "@/server/content/settings";
import { getQuizPage, hasPractice, readRoundLeaderboard } from "@/server/quiz/view";
import { quizIdOf } from "../params";

export const metadata: Metadata = { title: copy.metaTitle };

/**
 * One quiz, opened from its box on /quiz. Anyone can read about it; starting
 * needs an account. The page is made from the server's own view of the
 * attempt, so a refresh resumes it (or shows the result once it is finished).
 */
export default async function QuizDetailPage({ params }: PageProps<"/quiz/[id]">) {
  const { id } = await params;
  const quizId = quizIdOf(id);
  if (quizId === null) notFound();
  const session = await getSession();
  const userId = session?.user.id ?? null;
  const [view, rules, rows, practice] = await Promise.all([
    getQuizPage(userId, quizId),
    getSetting("coins.rules"),
    readRoundLeaderboard(quizId, userId),
    userId ? Promise.resolve(false) : hasPractice(),
  ]);
  if (!view) notFound();

  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <Link href="/quiz" className="lg-link">
          ← {copy.back}
        </Link>
      </div>
      {view.state === "ready" && (
        <header className="lg-round-head">
          <span className="lg-eyebrow">{copy.round.scoredKicker(view.quiz.categoryName)}</span>
          <h1 id="quiz-title">{view.quiz.title}</h1>
        </header>
      )}
      <div className="lg-twocol">
        <div className="min-w-0">
          <QuizChallenge view={view} signedIn={session !== null} rules={rules} hasPractice={practice} />
        </div>
        <RoundBoard rows={rows} />
      </div>
    </section>
  );
}
