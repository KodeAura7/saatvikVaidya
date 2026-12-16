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

async function makeQuiz(label: string, startedDaysAgo: number, endsInDays = 7, furtherReading?: string) {
  const title = `${E2E_QUIZ_PREFIX}${label} ${randomBytes(3).toString("hex")}`;
  const created = await e2eDb().quiz.create({
    data: {
      title,
      active: true,
      startsAt: new Date(Date.now() - startedDaysAgo * DAY),
      endsAt: new Date(Date.now() + endsInDays * DAY),
      furtherReading,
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
  await expect(page.getByRole("link", { name: quiz.v3.boardCta })).toHaveAttribute("href", /^\/quiz\/(practice|scratch)$/);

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
  await expect(page.getByRole("heading", { name: quiz.daily.spin.title, level: 1 })).toBeVisible();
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

test("spin: the wheel really turns, then the same question and coins as scratch", async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = collectErrors(page);
  const done = await makeQuiz("Delta", 1);
  const user = await signInAs(page, baseURL!, { role: "user", name: "Meera Kulkarni" });
  await finish(user.id, done.id, 100, 90);

  await page.goto("/quiz/spin");
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await expect(page.getByTestId("spin-wheel")).toBeVisible();
  await page.getByRole("button", { name: quiz.daily.spin.spin }).click();
  // While it turns the button is busy and the pointer ticks; the question comes when it stops.
  await expect(page.getByRole("button", { name: quiz.daily.spin.spinning })).toBeDisabled();
  await expect(page.getByTestId("spin-wheel")).toHaveClass(/ticking/);
  await expect(page.getByTestId("scratch-tries")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("scratch-tries")).toContainText(quiz.daily.scratch.tries(3, 100));

  await page.getByTestId("scratch-option").filter({ hasText: "Right answer" }).click();
  await expect(page.getByTestId("scratch-over")).toContainText(quiz.daily.scratch.won(100));
  expect(await e2eDb().coinLedger.count({ where: { userId: user.id, reason: "earn_scratch", amount: 100 } })).toBe(1);

  // Scratch & Win is a separate card: it is still open the same day.
  await page.goto("/quiz/scratch");
  await expect(page.getByRole("button", { name: quiz.daily.scratch.reveal })).toBeVisible();
  expect(errors).toEqual([]);
});

test("scratch: rubbing the foil with the pointer uncovers the question", async ({ page, baseURL }) => {
  const done = await makeQuiz("Echo", 1);
  const user = await signInAs(page, baseURL!, { role: "user", name: "Meera Kulkarni" });
  await finish(user.id, done.id, 100, 90);
  await page.goto("/quiz/scratch");
  const card = page.getByTestId("scratch-card");
  await expect(card).toBeVisible();
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + 8, box.y + 14);
  await page.mouse.down();
  for (let row = 0; row < 6; row++) {
    const y = box.y + 14 + row * ((box.height - 28) / 5);
    await page.mouse.move(box.x + (row % 2 ? box.width - 8 : 8), y, { steps: 14 });
    await page.mouse.move(box.x + (row % 2 ? 8 : box.width - 8), y, { steps: 14 });
  }
  await page.mouse.up();
  await expect(page.getByTestId("scratch-tries")).toBeVisible();
});

test("round page: rules, further reading and the round's own leaderboard; guests get the warm-up", async ({ page, baseURL, browser }) => {
  const errors = collectErrors(page);
  const round = await makeQuiz("Foxtrot", 1, 7, "Terminology guide | https://example.org/guide\nhttps://example.org/plain");
  const closed = await makeQuiz("Golf", 20, -10);
  // Another player has finished the round; the signed-in viewer has not started it.
  const otherContext = await browser.newContext();
  const other = await signInAs(await otherContext.newPage(), baseURL!, { role: "user", name: "Anil Deshmukh" });
  await finish(other.id, round.id, 90, 100);
  await otherContext.close();
  await signInAs(page, baseURL!, { role: "user", name: "Meera Kulkarni" });

  // Signed in: rules, chips, the round's board with the other player, and the links.
  await page.goto(`/quiz/${round.id}`);
  await expect(page.getByRole("heading", { level: 1, name: round.title })).toBeVisible();
  await expect(page.getByRole("heading", { name: quiz.round.rulesTitle })).toBeVisible();
  await expect(page.getByText(quiz.round.chips.questions(10))).toBeVisible();
  await expect(page.getByText(quiz.round.chips.marks(100))).toBeVisible();
  await expect(page.getByTestId("round-board")).toContainText("Anil D.");
  await expect(page.getByRole("button", { name: quiz.start })).toBeVisible();
  await page.getByText(quiz.round.furtherReading).click();
  await expect(page.getByRole("link", { name: "Terminology guide" })).toHaveAttribute("href", "https://example.org/guide");
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);

  // A guest sees the warm-up button and can check answers; a finished round supplies the questions.
  const guest = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const guestPage = await guest.newPage();
  await guestPage.goto(`${baseURL}/quiz/${round.id}`);
  await guestPage.getByRole("link", { name: quiz.round.guestPractice }).click();
  await expect(guestPage).toHaveURL(/\/quiz\/practice$/);
  await expect(guestPage.getByTestId("practice-counter")).toContainText("QUESTION 1 / 10");
  expect(await guestPage.content()).not.toContain("isCorrect");
  await guestPage.getByTestId("practice-option").first().click();
  await guestPage.getByRole("button", { name: quiz.practice.check }).click();
  await expect(guestPage.getByTestId("practice-answer")).toContainText("Correct answer:");
  await guestPage.getByRole("button", { name: quiz.practice.next }).click();
  await expect(guestPage.getByTestId("practice-counter")).toContainText("QUESTION 2 / 10");
  expect(await horizontalOverflow(guestPage)).toBeLessThanOrEqual(0);
  await guestPage.evaluate(() => window.scrollTo(0, 0)); // the sticky header would cover an option mid-scroll
  expect(await axeViolations(guestPage)).toEqual([]);
  await guest.close();
  expect(closed.id).toBeGreaterThan(0);
});
