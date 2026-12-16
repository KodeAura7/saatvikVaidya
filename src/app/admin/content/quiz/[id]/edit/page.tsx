import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/page-header";
import { QuizBuilder } from "@/components/admin/quiz-builder";
import { admin as copy } from "@/content/admin";
import { formatIstLocal } from "@/lib/quiz";
import { intId } from "@/server/admin/form";
import { getQuiz, listQuizCategoryOptions } from "@/server/admin/quiz";
import { requireAdmin } from "@/server/auth/session";
import { updateQuizAction } from "../../../actions";

export const metadata: Metadata = { title: copy.quiz.metaTitle };

export default async function EditQuizPage({
  params,
}: PageProps<"/admin/content/quiz/[id]/edit">) {
  await requireAdmin("content");
  const id = intId.safeParse((await params).id);
  const [quiz, categories] = await Promise.all([
    id.success ? getQuiz(id.data) : null,
    listQuizCategoryOptions(),
  ]);
  if (!quiz) notFound();
  return (
    <>
      <AdminPageHeader
        eyebrow={copy.quiz.eyebrow}
        title={copy.quiz.editTitle(quiz.title)}
      />
      <QuizBuilder
        mode="edit"
        action={updateQuizAction.bind(null, quiz.id)}
        initial={{
          title: quiz.title,
          description: quiz.description,
          categoryId: quiz.categoryId === null ? "" : String(quiz.categoryId),
          glyph: quiz.glyph,
          furtherReading: quiz.furtherReading,
          active: quiz.active,
          startsAt: quiz.startsAt ? formatIstLocal(quiz.startsAt) : "",
          endsAt: quiz.endsAt ? formatIstLocal(quiz.endsAt) : "",
          passPercent: quiz.passPercent,
        }}
        initialQuestions={quiz.questions.map((question) => ({ ...question, explanation: question.explanation ?? "" }))}
        categories={categories}
        lockedAttempts={quiz.attempts}
      />
    </>
  );
}
