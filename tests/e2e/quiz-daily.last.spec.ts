import { randomBytes } from "node:crypto";
import { test, expect } from "@playwright/test";
import { quiz } from "../../src/content/quiz";
import { E2E_QUIZ_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Quiz & Win daily play: the hero buttons, the round leaderboard and Scratch & Win.
// Quizzes are titled "E2E ..." and removed after each test (attempts and plays go with them).

test.describe.configure({ mode: "serial" });

const DAY = 24 * 60 * 60 * 1000;
const clean = () => e2eDb().quiz.deleteMany({ where: { title: { startsWith: E2E_QUIZ_PREFIX } } });
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await clean();
});
test.afterEach(clean);

async function makeQuiz(label: string, startedDaysAgo: number) {
  const title = `${E2E_QUIZ_PREFIX}${label} ${randomBytes(3).toString("hex")}`;
  const created = await e2eDb().quiz.create({
    data: {
      title,
      active: true,
      startsAt: new Date(Date.now() - startedDaysAgo * DAY),
      endsAt: new Date(Date.now() + 7 * DAY),
      questions: {
        create: Array.from({ length: 10 }, (_, i) => ({
          sortOrder: (i + 1) * 10,
          prompt: `${label} question ${i + 1}?`,
          points: 10,
          options: {
            create: [
              { sortOrder: 10, text: "Right answer", isCorrect: true },
              { sortOrder: 20, text: "Wrong answer", isCorrect: false },
              { sortOrder: 30, text: "Other answer", isCorrect: false },
            ],
          },
        })),
      },
    },
  });
  return { id: created.id, title };
}

const finish = (userId: string, quizId: number, score: number, seconds: number) =>
  e2eDb().quizAttempt.create({
    data: { userId, quizId, answers: {}, submittedAt: new Date(), score, maxScore: 100, correctCount: score / 10, timeTakenSeconds: seconds },
  });

test("lobby: hero buttons, round leaderboard switch and the two daily cards", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const newer = await makeQuiz("Alpha", 1);
  const older = await makeQuiz("Bravo", 3);
  const user = await signInAs(page, baseURL!, { role: "user", name: "Meera Kulkarni" });
  await finish(user.id, newer.id, 80, 120);
  await finish(user.id, older.id, 50, 200);

  await page.goto("/quiz");
  await expect(page.getByRole("link", { name: quiz.v3.explore })).toBeVisible();
  await expect(page.getByRole("link", { name: quiz.v3.boardCta })).toHaveAttribute("href", "/quiz/scratch");

  // The board starts on the newest round and switches with the picker.
  const board = page.locator("#lg-standing-results, .lg-standing-results");
  await expect(page.getByLabel(quiz.v3.roundLabel)).toHaveValue(String(newer.id));
  await expect(board).toContainText("Meera K.");
  await expect(board).toContainText("80");
  await page.getByLabel(quiz.v3.roundLabel).selectOption(String(older.id));
  await expect(page).toHaveURL(new RegExp(`round=${older.id}`));
  await expect(page.getByLabel(quiz.v3.roundLabel)).toHaveValue(String(older.id));
  await expect(board).toContainText("50");
  await expect(board).not.toContainText("80");

  // Both daily cards are there; the wheel is a coming-soon page.
  await expect(page.getByRole("heading", { name: quiz.daily.scratch.title })).toBeVisible();
  await expect(page.getByRole("heading", { name: quiz.daily.spin.title })).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole("link", { name: quiz.daily.spin.open }).click();
  await expect(page.getByText(quiz.daily.spin.soon)).toBeVisible();
  expect(errors).toEqual([]);
});

test("scratch: wrong first, then right earns 50 coins; the card is then over for the day", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const done = await makeQuiz("Charlie", 1);
  const user = await signInAs(page, baseURL!, { role: "user", name: "Meera Kulkarni" });

  // Nothing finished yet: the card is locked.
  await page.goto("/quiz/scratch");
  await expect(page.getByRole("heading", { name: quiz.daily.scratch.locked })).toBeVisible();

  await finish(user.id, done.id, 100, 90);
  await page.goto("/quiz/scratch");
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: quiz.daily.scratch.reveal }).click();
  await expect(page.getByTestId("scratch-tries")).toContainText(quiz.daily.scratch.tries(3, 100));
  expect(await page.content()).not.toContain("isCorrect");
  expect(await axeViolations(page)).toEqual([]);

  await page.getByTestId("scratch-option").filter({ hasText: "Wrong answer" }).click();
  await expect(page.getByTestId("scratch-message")).toContainText(quiz.daily.scratch.wrong);
  await expect(page.getByTestId("scratch-tries")).toContainText(quiz.daily.scratch.tries(2, 50));
  await page.getByTestId("scratch-option").filter({ hasText: "Right answer" }).click();

  await expect(page.getByTestId("scratch-over")).toContainText(quiz.daily.scratch.won(50));
  const rows = await e2eDb().coinLedger.findMany({ where: { userId: user.id, reason: "earn_scratch" } });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ amount: 50 });

  // A reload shows the same result and credits nothing more.
  await page.reload();
  await expect(page.getByTestId("scratch-over")).toBeVisible();
  expect(await e2eDb().coinLedger.count({ where: { userId: user.id, reason: "earn_scratch" } })).toBe(1);
  expect(errors).toEqual([]);
});
