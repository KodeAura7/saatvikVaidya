"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import { saveAnswer, startAttempt, submitAttempt } from "@/server/quiz/attempts";
import { DAILY_KINDS } from "@/lib/scratch";
import { checkPracticeAnswer, type PracticeCheck } from "@/server/quiz/view";
import { answerScratch, type ScratchAnswer } from "@/server/quiz/scratch";

// Quiz & Win actions. Each one checks the session itself and reads the user's
// own attempt only; ids from the client are validated and never trusted for
// whose attempt it is.

const id = z.coerce.number().int().positive().max(2_147_483_647);

export async function startQuizAction(formData: FormData): Promise<void> {
  const session = await getSession();
  const quizId = id.safeParse(formData.get("quizId"));
  const page = quizId.success ? `/quiz/${quizId.data}` : "/quiz";
  if (!session) redirect(signInPath(page));
  if (quizId.success) await startAttempt(session.user.id, quizId.data);
  revalidatePath("/quiz", "layout");
  redirect(page);
}

export type SaveAnswerResponse = { status: "saved" | "expired" | "finished" | "invalid" | "signed_out" };

export async function saveAnswerAction(rawQuizId: number, rawQuestionId: number, rawOptionId: number): Promise<SaveAnswerResponse> {
  const session = await getSession();
  if (!session) return { status: "signed_out" };
  const parsed = z.tuple([id, id, id]).safeParse([rawQuizId, rawQuestionId, rawOptionId]);
  if (!parsed.success) return { status: "invalid" };
  const result = await saveAnswer(session.user.id, parsed.data[0], parsed.data[1], parsed.data[2]);
  if (result.status === "no_attempt") return { status: "invalid" };
  return { status: result.status };
}

export async function submitQuizAction(rawQuizId: number): Promise<{ ok: boolean }> {
  const session = await getSession();
  const quizId = id.safeParse(rawQuizId);
  if (!session || !quizId.success) return { ok: false };
  const result = await submitAttempt(session.user.id, quizId.data);
  revalidatePath("/quiz", "layout");
  return { ok: result !== null };
}

const option = z.coerce.number().int().positive().max(2_147_483_647);

/** One try on today's Scratch & Win card. Reads the session itself; the card is the user's own. */
export async function answerScratchAction(rawOptionId: number, rawKind: string): Promise<ScratchAnswer> {
  const session = await getSession();
  if (!session) return { status: "signed_out" };
  const optionId = option.safeParse(rawOptionId);
  const kind = z.enum(DAILY_KINDS).safeParse(rawKind);
  if (!optionId.success || !kind.success) return { status: "invalid" };
  const result = await answerScratch(session.user.id, optionId.data, kind.data);
  if (result.status === "right") revalidatePath("/coins");
  return result;
}

/** The answer to one warm-up question. Open to guests; only finished quizzes' questions are ever answered. */
export async function checkPracticeAction(rawQuestionId: number): Promise<PracticeCheck | null> {
  const questionId = id.safeParse(rawQuestionId);
  return questionId.success ? checkPracticeAnswer(questionId.data) : null;
}
