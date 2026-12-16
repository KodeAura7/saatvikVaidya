import "server-only";
import { z } from "zod";
import { SCRATCH_TRIES, WHEEL_SEGMENTS, type DailyKind, istDay, scratchReward } from "@/lib/scratch";
import { creditScratchReward, ledgerTransaction, lockUser } from "@/server/coins/ledger";
import { getSetting } from "@/server/content/settings";
import { db } from "@/server/db";
import { closeExpiredAttempts } from "./attempts";

// Scratch & Win. One play per user per India-time day. The question is picked
// from the quizzes the user has finished. The right option is never sent
// until the play is over (solved, or all tries used).

const optionIds = z.array(z.number().int()).catch([]);

export type ScratchView =
  | { state: "signed_out" }
  /** The user has not finished any quiz, so there is nothing to ask. */
  | { state: "locked" }
  | {
      state: "playing";
      question: { prompt: string; options: { id: number; text: string }[] };
      wrongOptionIds: number[];
      triesLeft: number;
      nextReward: number;
      /** Which of the wheel's 6 segments the pointer lands on (the wheel is for show; the question is already chosen). */
      slot: number;
    }
  | {
      state: "over";
      solved: boolean;
      coins: number;
      question: { prompt: string; explanation: string | null };
      correctText: string;
      wrongOptionIds: number[];
    };

/** Today's card for the user; creates it (picking a question) on first look. */
export async function getScratch(userId: string | null, kind: DailyKind = "scratch", now = new Date()): Promise<ScratchView> {
  if (!userId) return { state: "signed_out" };
  await closeExpiredAttempts(now);
  const day = istDay(now);
  let play = await db.scratchPlay.findUnique({ where: { userId_day_kind: { userId, day, kind } } });
  if (!play) {
    const pool = await db.quizQuestion.findMany({
      where: { quiz: { attempts: { some: { userId, submittedAt: { not: null } } } } },
      select: { id: true },
    });
    if (pool.length === 0) return { state: "locked" };
    const pick = pool[Math.floor(Math.random() * pool.length)]!;
    try {
      play = await db.scratchPlay.create({ data: { userId, day, kind, questionId: pick.id, wrongOptionIds: [] } });
    } catch {
      // Two tabs at once: the other one made today's card first.
      play = await db.scratchPlay.findUnique({ where: { userId_day_kind: { userId, day, kind } } });
      if (!play) return { state: "locked" };
    }
  }
  return viewOf(play);
}

async function viewOf(play: { questionId: number; wrongOptionIds: unknown; solved: boolean; coinsAwarded: number }): Promise<ScratchView> {
  const question = await db.quizQuestion.findUniqueOrThrow({
    where: { id: play.questionId },
    select: {
      prompt: true,
      explanation: true,
      options: { orderBy: { sortOrder: "asc" }, select: { id: true, text: true, isCorrect: true } },
    },
  });
  const wrong = optionIds.parse(play.wrongOptionIds);
  if (play.solved || wrong.length >= SCRATCH_TRIES) {
    return {
      state: "over",
      solved: play.solved,
      coins: play.coinsAwarded,
      question: { prompt: question.prompt, explanation: question.explanation },
      correctText: question.options.find((option) => option.isCorrect)?.text ?? "",
      wrongOptionIds: wrong,
    };
  }
  return {
    state: "playing",
    question: { prompt: question.prompt, options: question.options.map(({ id, text }) => ({ id, text })) },
    wrongOptionIds: wrong,
    triesLeft: SCRATCH_TRIES - wrong.length,
    nextReward: scratchReward(wrong.length),
    slot: play.questionId % WHEEL_SEGMENTS,
  };
}

export type ScratchAnswer =
  | { status: "invalid" | "signed_out" | "over" }
  | { status: "right"; coins: number }
  | { status: "wrong"; triesLeft: number };

/** One try on today's card. The user's lock makes a double click count once. */
export async function answerScratch(userId: string, optionId: number, kind: DailyKind = "scratch", now = new Date()): Promise<ScratchAnswer> {
  const day = istDay(now);
  const rules = await getSetting("coins.rules");
  return ledgerTransaction(async (tx): Promise<ScratchAnswer> => {
    await lockUser(tx, userId);
    const play = await tx.scratchPlay.findUnique({
      where: { userId_day_kind: { userId, day, kind } },
      include: { question: { select: { options: { select: { id: true, isCorrect: true } } } } },
    });
    if (!play) return { status: "invalid" };
    const wrong = optionIds.parse(play.wrongOptionIds);
    if (play.solved || wrong.length >= SCRATCH_TRIES) return { status: "over" };
    const chosen = play.question.options.find((option) => option.id === optionId);
    if (!chosen || wrong.includes(optionId)) return { status: "invalid" };
    if (!chosen.isCorrect) {
      const next = [...wrong, optionId];
      await tx.scratchPlay.update({ where: { id: play.id }, data: { wrongOptionIds: next } });
      return { status: "wrong", triesLeft: SCRATCH_TRIES - next.length };
    }
    const coins = await creditScratchReward(tx, userId, play.id, scratchReward(wrong.length), rules);
    await tx.scratchPlay.update({ where: { id: play.id }, data: { solved: true, coinsAwarded: coins } });
    return { status: "right", coins };
  });
}
