import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { settingDefaults } from "@/content/settings";
import { istDay, scratchReward } from "@/lib/scratch";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { answerScratch, getScratch } from "./scratch";

// Scratch & Win: one card a day from a finished quiz; 100 / 50 / 10 coins for
// the 1st / 2nd / 3rd try; nothing leaks before the card is over.

const DAY = 24 * 60 * 60 * 1000;

/** A user who has finished a one-question quiz (options: Right, Wrong A, Wrong B, Wrong C). */
async function finishedUser() {
  const userId = await makeUser(db);
  const quiz = await db.quiz.create({
    data: {
      title: "Done quiz",
      active: true,
      startsAt: new Date(Date.now() - DAY),
      endsAt: new Date(Date.now() + DAY),
      questions: {
        create: [
          {
            prompt: "Which term?",
            explanation: "Because.",
            options: {
              create: [
                { sortOrder: 10, text: "Right", isCorrect: true },
                { sortOrder: 20, text: "Wrong A" },
                { sortOrder: 30, text: "Wrong B" },
                { sortOrder: 40, text: "Wrong C" },
              ],
            },
          },
        ],
      },
    },
    include: { questions: { include: { options: { orderBy: { sortOrder: "asc" } } } } },
  });
  await db.quizAttempt.create({ data: { userId, quizId: quiz.id, answers: {}, submittedAt: new Date() } });
  const options = quiz.questions[0]!.options;
  return { userId, right: options[0]!.id, wrong: options.slice(1).map((o) => o.id) };
}

const balance = async (userId: string) =>
  (await db.coinLedger.aggregate({ where: { userId }, _sum: { amount: true } }))._sum.amount ?? 0;

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
});

beforeEach(async () => {
  await clearAuthTables(db);
  await db.quiz.deleteMany();
  await db.setting.update({ where: { key: "coins.rules" }, data: { value: settingDefaults["coins.rules"] } });
});

afterAll(async () => {
  await db.$disconnect();
});

describe("reward steps", () => {
  it("pays 100, 50, 10 and then nothing", () => {
    expect([0, 1, 2, 3].map(scratchReward)).toEqual([100, 50, 10, 0]);
  });

  it("works out the India-time day", () => {
    expect(istDay(new Date("2026-12-15T18:29:00Z"))).toBe("2026-12-15");
    expect(istDay(new Date("2026-12-15T18:31:00Z"))).toBe("2026-12-16");
  });
});

describe("today's card", () => {
  it("needs a sign-in and a finished quiz", async () => {
    expect(await getScratch(null)).toEqual({ state: "signed_out" });
    const userId = await makeUser(db);
    expect(await getScratch(userId)).toEqual({ state: "locked" });
  });

  it("asks a question from a finished quiz, once a day, without the answer", async () => {
    const fx = await finishedUser();
    const view = await getScratch(fx.userId);
    expect(view).toMatchObject({ state: "playing", triesLeft: 3, nextReward: 100 });
    expect(JSON.stringify(view)).not.toContain("isCorrect");
    await getScratch(fx.userId);
    expect(await db.scratchPlay.count({ where: { userId: fx.userId } })).toBe(1);
  });

  it("only draws from quizzes the user has finished", async () => {
    const fx = await finishedUser();
    await db.quizAttempt.updateMany({ where: { userId: fx.userId }, data: { submittedAt: null, startedAt: new Date() } });
    expect(await getScratch(fx.userId)).toEqual({ state: "locked" });
  });
});

describe("answering", () => {
  it("pays 100 coins on the first try, once", async () => {
    const fx = await finishedUser();
    await getScratch(fx.userId);
    expect(await answerScratch(fx.userId, fx.right)).toEqual({ status: "right", coins: 100 });
    expect(await balance(fx.userId)).toBe(100);
    expect(await answerScratch(fx.userId, fx.right)).toEqual({ status: "over" });
    expect(await balance(fx.userId)).toBe(100);
    const view = await getScratch(fx.userId);
    expect(view).toMatchObject({ state: "over", solved: true, coins: 100, correctText: "Right" });
  });

  it("pays 50 on the second try and 10 on the third", async () => {
    const second = await finishedUser();
    await getScratch(second.userId);
    expect(await answerScratch(second.userId, second.wrong[0]!)).toEqual({ status: "wrong", triesLeft: 2 });
    expect(await answerScratch(second.userId, second.right)).toEqual({ status: "right", coins: 50 });

    const third = await finishedUser();
    await getScratch(third.userId);
    await answerScratch(third.userId, third.wrong[0]!);
    await answerScratch(third.userId, third.wrong[1]!);
    expect(await answerScratch(third.userId, third.right)).toEqual({ status: "right", coins: 10 });
    expect(await balance(third.userId)).toBe(10);
    expect(await db.coinLedger.count({ where: { reason: "earn_scratch" } })).toBe(2);
  });

  it("ends after three wrong tries with no coins and shows the answer", async () => {
    const fx = await finishedUser();
    await getScratch(fx.userId);
    for (const id of fx.wrong) await answerScratch(fx.userId, id);
    expect(await answerScratch(fx.userId, fx.right)).toEqual({ status: "over" });
    expect(await balance(fx.userId)).toBe(0);
    expect(await getScratch(fx.userId)).toMatchObject({ state: "over", solved: false, coins: 0, correctText: "Right" });
  });

  it("refuses an option that is not on the card, a repeat of a wrong one, and a missing card", async () => {
    const fx = await finishedUser();
    expect(await answerScratch(fx.userId, fx.right)).toEqual({ status: "invalid" });
    await getScratch(fx.userId);
    expect(await answerScratch(fx.userId, 2_000_000_000)).toEqual({ status: "invalid" });
    await answerScratch(fx.userId, fx.wrong[0]!);
    expect(await answerScratch(fx.userId, fx.wrong[0]!)).toEqual({ status: "invalid" });
  });

  it("credits nothing when coins are switched off", async () => {
    const fx = await finishedUser();
    await db.setting.update({
      where: { key: "coins.rules" },
      data: { value: { ...settingDefaults["coins.rules"], enabled: false } },
    });
    await getScratch(fx.userId);
    expect(await answerScratch(fx.userId, fx.right)).toEqual({ status: "right", coins: 0 });
    expect(await balance(fx.userId)).toBe(0);
  });

  it("gives a new card the next India-time day", async () => {
    const fx = await finishedUser();
    await getScratch(fx.userId);
    await answerScratch(fx.userId, fx.right);
    const tomorrow = new Date(Date.now() + DAY);
    expect(await getScratch(fx.userId, "scratch", tomorrow)).toMatchObject({ state: "playing", triesLeft: 3 });
  });
});
