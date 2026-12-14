import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuizChallenge } from "@/components/site/quiz/quiz-challenge";
import { SideLeaderboard } from "@/components/site/quiz/side-leaderboard";
import { quiz as copy } from "@/content/quiz";
import { getSession } from "@/server/auth/session";
import { getSetting } from "@/server/content/settings";
import { getQuizPage, readLeaderboard } from "@/server/quiz/view";
import { boardOf, quizIdOf } from "../params";

export const metadata: Metadata = { title: copy.metaTitle };

/**
 * One quiz, opened from its box on /quiz. Anyone can read about it; starting
 * needs an account. The page is made from the server's own view of the
 * attempt, so a refresh resumes it (or shows the result once it is finished).
 */
export default async function QuizDetailPage({ params, searchParams }: PageProps<"/quiz/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const quizId = quizIdOf(id);
  if (quizId === null) notFound();
  const session = await getSession();
  const userId = session?.user.id ?? null;
  const [view, rules, board] = await Promise.all([
    getQuizPage(userId, quizId),
    getSetting("coins.rules"),
    readLeaderboard(boardOf(query.board), userId),
  ]);
  if (!view) notFound();

  return (
    <section className="lg-wrap" lang="en">
      <div className="lg-top">
        <Link href="/quiz" className="lg-link">
          ← {copy.back}
        </Link>
      </div>
      <div className="lg-twocol">
        <div className="min-w-0">
          <QuizChallenge view={view} signedIn={session !== null} rules={rules} />
        </div>
        <SideLeaderboard board={board} path={`/quiz/${quizId}`} />
      </div>
    </section>
  );
}
