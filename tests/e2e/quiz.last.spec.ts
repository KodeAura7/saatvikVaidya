import { randomBytes } from "node:crypto";
import { test, expect, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { admin } from "../../src/content/admin";
import { coins } from "../../src/content/coins";
import { home } from "../../src/content/home";
import { quiz } from "../../src/content/quiz";
import { E2E_EMAIL_DOMAIN, E2E_QUIZ_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Quiz & Win (P2.3), end to end: the category boxes on /quiz, a play-through
// with coins on /quiz/[id], resuming after a refresh, running out of time,
// and the leaderboards. The homepage shows the newest open quiz, so the file
// runs in the "-last" projects, after the exclusive ones (see
// playwright.config.ts). Quizzes are titled "E2E ..." and removed by
// tests/e2e/cleanup.ts (attempts go with them); categories are keyed "e2e-...".

test.describe.configure({ mode: "serial" });

async function removeE2eQuizzes() {
  await e2eDb().quiz.deleteMany({ where: { title: { startsWith: E2E_QUIZ_PREFIX } } });
  await e2eDb().quizCategory.deleteMany({ where: { key: { startsWith: "e2e-" } } });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await removeE2eQuizzes();
});

test.afterEach(removeE2eQuizzes);

const DAY = 24 * 60 * 60 * 1000;

/** A 10-question quiz open for the week (first option of each question is right). */
async function openQuiz(options: { startsInDays?: number; categoryId?: number } = {}) {
  const offset = (options.startsInDays ?? -1) * DAY;
  const title = `${E2E_QUIZ_PREFIX}Quiz ${randomBytes(3).toString("hex")}`;
  const created = await e2eDb().quiz.create({
    data: {
      title,
      categoryId: options.categoryId,
      active: true,
      passPercent: 60,
      startsAt: new Date(Date.now() + offset),
      endsAt: new Date(Date.now() + offset + 7 * DAY),
      questions: {
        create: Array.from({ length: 10 }, (_, i) => ({
          sortOrder: (i + 1) * 10,
          prompt: `E2E question ${i + 1}?`,
          points: 10,
          explanation: `E2E explanation ${i + 1}`,
          options: {
            create: [
              { sortOrder: 10, text: "Right answer", isCorrect: true },
              { sortOrder: 20, text: "Wrong answer", isCorrect: false },
            ],
          },
        })),
      },
    },
  });
  return { id: created.id, title, path: `/quiz/${created.id}` };
}

/** The box of quiz `title` on /quiz. */
const box = (page: Page, title: string) => page.getByTestId("quiz-box").filter({ hasText: title });

const question = (page: Page, n: number) =>
  page.getByRole("group", { name: quiz.play.question(n, 10) });

async function answer(page: Page, n: number, right: boolean) {
  await question(page, n)
    .getByLabel(right ? "Right answer" : "Wrong answer")
    .check();
}

test("play through: answers, score, coins once, explanations, leaderboard", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const open = await openQuiz();
  const user = await signInAs(page, baseURL!, { role: "user", name: "Meera Kulkarni" });

  // The homepage shows the live quiz.
  await page.goto("/");
  const section = page.locator("#quiz");
  await expect(section.getByText(home.community.quiz.leadOpen(open.title))).toBeVisible();
  await section.getByRole("link", { name: home.community.quiz.start }).click();

  // It lands on the boxes; the quiz's box opens its page.
  await expect(page).toHaveURL(/\/quiz$/);
  await box(page, open.title).click();
  await expect(page).toHaveURL(new RegExp(`${open.path}$`));
  await expect(page.getByRole("heading", { level: 1, name: open.title })).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  // No questions before starting.
  await expect(page.getByText("E2E question 1?")).toHaveCount(0);

  await page.getByRole("button", { name: quiz.start }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(question(page, 10)).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);

  // No answer key in the page the player is given.
  const html = await page.content();
  expect(html).not.toContain("E2E explanation");
  expect(html).not.toContain("isCorrect");

  for (let n = 1; n <= 10; n++) await answer(page, n, n <= 7);
  await expect(page.getByText(quiz.play.answered(10, 10))).toBeVisible();
  await page.getByRole("button", { name: quiz.play.submit }).click();

  await expect(page.getByRole("heading", { name: quiz.result.title })).toBeVisible();
  await expect(page.getByText(quiz.result.score(70, 100))).toBeVisible();
  await expect(page.getByText(quiz.result.correct(7, 10))).toBeVisible();
  await expect(page.getByText(quiz.result.earned(100))).toBeVisible();
  const review = page.getByTestId("quiz-review");
  await expect(review).toHaveCount(10);
  await expect(review.first()).toContainText("E2E explanation 1");
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);

  // A refresh shows the same result and credits nothing more.
  await page.reload();
  await expect(page.getByText(quiz.result.earned(100))).toBeVisible();
  const rows = await e2eDb().coinLedger.findMany({ where: { userId: user.id } });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ reason: "earn_quiz", amount: 100 });

  // The coins show in the history.
  await page.goto("/coins");
  await expect(page.getByText(coins.history.reason.earn_quiz())).toBeVisible();

  // Second visit to start is a no-op: still one attempt, and its box says played.
  await page.goto("/quiz");
  await expect(box(page, open.title)).toContainText(quiz.grid.played);
  await page.goto(open.path);
  await expect(page.getByRole("button", { name: quiz.start })).toHaveCount(0);
  expect(await e2eDb().quizAttempt.count({ where: { userId: user.id } })).toBe(1);

  // Leaderboard: first name and last initial, and the user's own rank.
  await page.goto("/quiz/leaderboard");
  await expect(page.getByRole("heading", { level: 1, name: quiz.leaderboard.title })).toBeVisible();
  await expect(page.getByTestId("your-rank")).toContainText(quiz.leaderboard.yourRank(1));
  const row = page.getByTestId("leaderboard-row").first();
  await expect(row).toContainText("Meera K.");
  await expect(page.locator("main")).not.toContainText("Kulkarni");
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("a refresh keeps the answers and the timer; late answers are not counted", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const open = await openQuiz();
  const user = await signInAs(page, baseURL!, { role: "user" });

  await page.goto(open.path);
  await page.getByRole("button", { name: quiz.start }).click();
  await answer(page, 1, true);
  await answer(page, 2, true);
  await answer(page, 3, false);
  await expect(page.getByText(quiz.play.answered(3, 10))).toBeVisible();

  // Saved on the server one at a time: wait for all three, then refresh.
  await expect
    .poll(async () => {
      const attempt = await e2eDb().quizAttempt.findFirst({ where: { userId: user.id } });
      return Object.keys((attempt?.answers as Record<string, number> | undefined) ?? {}).length;
    })
    .toBe(3);
  await page.reload();
  await expect(page.getByText(quiz.play.answered(3, 10))).toBeVisible();
  await expect(question(page, 1).getByLabel("Right answer")).toBeChecked();
  await expect(question(page, 3).getByLabel("Wrong answer")).toBeChecked();
  await expect(page.getByRole("timer")).toBeVisible();

  // The server's clock decides: move the start back so the time is up.
  await e2eDb().quizAttempt.updateMany({
    where: { userId: user.id },
    data: { startedAt: new Date(Date.now() - 6 * 60_000) },
  });
  await answer(page, 4, true);
  await expect(page.getByRole("heading", { name: quiz.result.title })).toBeVisible();
  // Two right answers were in time; the late one (and the rest) don't count.
  await expect(page.getByText(quiz.result.score(20, 100))).toBeVisible();
  await expect(page.getByText(quiz.result.notEarned(60))).toBeVisible();
  const attempt = await e2eDb().quizAttempt.findFirstOrThrow({ where: { userId: user.id } });
  expect(Object.keys(attempt.answers as object)).toHaveLength(3);
  expect(attempt).toMatchObject({ score: 20, timeTakenSeconds: 300, coinsAwarded: 0 });
  expect(await e2eDb().coinLedger.count({ where: { userId: user.id } })).toBe(0);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("a quiz left unfinished is scored when time runs out, on the next visit", async ({ page, baseURL }) => {
  const open = await openQuiz();
  const user = await signInAs(page, baseURL!, { role: "user" });
  await page.goto(open.path);
  await page.getByRole("button", { name: quiz.start }).click();
  for (let n = 1; n <= 6; n++) await answer(page, n, true);
  await expect(page.getByText(quiz.play.answered(6, 10))).toBeVisible();
  await expect
    .poll(async () => {
      const attempt = await e2eDb().quizAttempt.findFirst({ where: { userId: user.id } });
      return Object.keys((attempt?.answers as object | undefined) ?? {}).length;
    })
    .toBe(6);
  await e2eDb().quizAttempt.updateMany({
    where: { userId: user.id },
    data: { startedAt: new Date(Date.now() - 20 * 60_000) },
  });
  await page.goto(open.path);
  await expect(page.getByText(quiz.result.score(60, 100))).toBeVisible();
  await expect(page.getByText(quiz.result.earned(100))).toBeVisible();
});

test("signed out: the quiz can be read but needs sign-in; a coming quiz shows when it opens", async ({ page }) => {
  const open = await openQuiz();
  await page.goto(open.path);
  await expect(page.getByRole("link", { name: quiz.signIn })).toBeVisible();
  await expect(page.getByRole("button", { name: quiz.start })).toHaveCount(0);
  await expect(page.getByText("E2E question 1?")).toHaveCount(0);
  expect(await axeViolations(page)).toEqual([]);

  await e2eDb().quiz.deleteMany({ where: { title: { startsWith: E2E_QUIZ_PREFIX } } });
  const coming = await openQuiz({ startsInDays: 3 });
  await page.goto("/");
  await expect(page.locator("#quiz").getByText(/^Opens /)).toBeVisible();
  await expect(page.locator("#quiz").getByRole("link", { name: home.community.quiz.start })).toHaveCount(0);
  await page.goto("/quiz");
  await expect(box(page, coming.title)).toContainText(/Opens /);
  await box(page, coming.title).click();
  await expect(page.getByRole("heading", { level: 1, name: coming.title })).toBeVisible();
  await expect(page.getByText(quiz.upcoming.title)).toBeVisible();
  await expect(page.getByRole("link", { name: quiz.signIn })).toHaveCount(0);
  // The quiz isn't running, so no timer is shown.
  await expect(page.locator("section[aria-labelledby=quiz-title]").getByText(/^\d+:\d{2}$/)).toHaveCount(0);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
});

test("the boxes are grouped under their category, open ones first", async ({ page }) => {
  const errors = collectErrors(page);
  const suffix = randomBytes(3).toString("hex");
  const category = await e2eDb().quizCategory.create({
    data: { key: `e2e-${suffix}`, name: `E2E Doshas ${suffix}`, glyph: "दो", sortOrder: -1000 },
  });
  const coming = await openQuiz({ startsInDays: 2, categoryId: category.id });
  const open = await openQuiz({ categoryId: category.id });
  await page.goto("/quiz");
  const group = page.getByRole("region", { name: category.name });
  await expect(group.getByRole("heading", { level: 2, name: category.name })).toBeVisible();
  const boxes = group.getByTestId("quiz-box");
  await expect(boxes).toHaveCount(2);
  await expect(boxes.nth(0)).toContainText(open.title);
  await expect(boxes.nth(0)).toContainText(/Open till /);
  await expect(boxes.nth(1)).toContainText(coming.title);
  await expect(boxes.nth(1)).toContainText(/Opens /);
  // Its sort order puts it before every other group.
  await expect(page.locator("#quizzes h2").first()).toHaveText(category.name);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);

  // The boxes sit in one row that scrolls sideways, with a View all link.
  await expect(group.getByTestId("quiz-row")).toHaveCSS("overflow-x", "auto");
  await group.getByRole("link", { name: quiz.grid.viewAllLabel(category.name) }).click();
  await expect(page).toHaveURL(new RegExp(`view=e2e-${suffix}`));
  await expect(page.locator("#quizzes h2")).toHaveText([category.name]);
  await expect(page.getByTestId("quiz-box")).toHaveCount(2);
  await expect(page.getByTestId("quiz-row")).toHaveCount(0);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  // The link jumps to #quizzes; scrolled there, the sticky header sits over
  // the hero's link and axe counts that as a small target.
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole("link", { name: quiz.grid.backToRows }).click();
  await expect(page.getByTestId("quiz-view-all").first()).toBeVisible();

  await boxes.nth(0).click();
  await expect(page.getByRole("heading", { level: 1, name: open.title })).toBeVisible();
  await page.getByRole("link", { name: quiz.back }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  expect(errors).toEqual([]);
});

test("leaderboards: ranked by score then time, short names, own rank", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const open = await openQuiz();
  const db = e2eDb();
  const type = await db.userType.findUniqueOrThrow({ where: { key: "customer" } });
  const others = [
    { name: "Anil Deshpande", score: 90, seconds: 200 },
    { name: "Bina Shah", score: 80, seconds: 90 },
    { name: "Chetan Rao", score: 80, seconds: 150 },
  ];
  for (const other of others) {
    const id = randomBytes(12).toString("base64url");
    await db.user.create({
      data: {
        id,
        name: other.name,
        email: `e2e-${id}@${E2E_EMAIL_DOMAIN}`,
        emailVerified: true,
        userTypeId: type.id,
        termsAcceptedAt: new Date(),
      },
    });
    await db.quizAttempt.create({
      data: {
        userId: id,
        quizId: open.id,
        answers: {},
        submittedAt: new Date(),
        score: other.score,
        maxScore: 100,
        correctCount: other.score / 10,
        timeTakenSeconds: other.seconds,
      },
    });
  }
  const me = await signInAs(page, baseURL!, { role: "user", name: "Dev Patil" });
  await db.quizAttempt.create({
    data: {
      userId: me.id,
      quizId: open.id,
      answers: {},
      submittedAt: new Date(),
      score: 80,
      maxScore: 100,
      correctCount: 8,
      timeTakenSeconds: 120,
    },
  });

  await page.goto("/quiz/leaderboard");
  const rows = page.getByTestId("leaderboard-row");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("Anil D.");
  await expect(rows.nth(1)).toContainText("Bina S.");
  await expect(rows.nth(2)).toContainText("Dev P.");
  await expect(rows.nth(2)).toContainText(quiz.leaderboard.you);
  await expect(rows.nth(3)).toContainText("Chetan R.");
  await expect(page.getByTestId("your-rank")).toContainText(quiz.leaderboard.yourRank(3));
  await expect(page.locator("main")).not.toContainText("Deshpande");
  // The column headings show; the attempt time has its own column on wide screens.
  const columns = quiz.leaderboard.columns;
  for (const heading of [columns.rank, columns.photo, columns.name, columns.score, columns.time]) {
    await expect(page.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
  }
  const wide = (page.viewportSize()?.width ?? 0) >= 640;
  await expect(page.getByRole("columnheader", { name: columns.attempted, exact: true })).toBeVisible({ visible: wide });
  await expect(rows.nth(0)).toContainText("AD"); // the initials photo
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);

  // A name opens that player's public quiz profile, for anyone.
  await page.getByRole("link", { name: quiz.leaderboard.viewProfile("Anil D.") }).click();
  await expect(page).toHaveURL(/\/quiz\/players\//);
  await expect(page.getByRole("heading", { level: 1, name: "Anil D." })).toBeVisible();
  await expect(page.getByTestId("player-attempt")).toHaveCount(1);
  await expect(page.getByTestId("player-attempt").first()).toContainText(open.title);
  await expect(page.getByTestId("player-attempt").first()).toContainText("90/100");
  await expect(page.locator("main")).not.toContainText("Deshpande");
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  // Signed out too.
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Anil D." })).toBeVisible();
  await page.context().addCookies(cookies);
  await page.getByRole("link", { name: quiz.player.back }).click();
  await expect(page).toHaveURL(/\/quiz\/leaderboard$/);

  await page.getByRole("link", { name: quiz.leaderboard.periods.month }).click();
  await expect(page).toHaveURL(/period=month/);
  await expect(page.getByRole("link", { name: quiz.leaderboard.periods.month })).toHaveAttribute("aria-current", "page");
  // The month also counts earlier quizzes, so a dev database with older
  // attempts shows extra rows below ours; only the order of the first four matters.
  await expect(rows.nth(3)).toContainText("Chetan R.");
  await expect(rows.nth(0)).toContainText("Anil D.");
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("admin: the quiz form has the week and pass mark", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin" });
  await page.goto("/admin/content/quiz/new");
  const text = admin.quiz.form;
  await expect(page.getByLabel(text.startsAt)).toBeVisible();
  await expect(page.getByLabel(text.endsAt)).toBeVisible();
  await expect(page.getByLabel(text.passPercent)).toHaveValue("60");
  // The category list comes from Quiz categories (seeded), with "none" first.
  await expect(page.getByLabel(text.category)).toHaveValue("");
  await expect(page.getByLabel(text.category).locator("option")).not.toHaveCount(1);
  await expect(page.getByLabel(text.glyph)).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
});

test("admin: a played quiz can't be deleted", async ({ page, baseURL }) => {
  const open = await openQuiz();
  const player = await signInAs(page, baseURL!, { role: "user" });
  await e2eDb().quizAttempt.create({ data: { userId: player.id, quizId: open.id, answers: {} } });
  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "admin", adminRole: "content" });

  await page.goto("/admin/content/quiz");
  await page.getByRole("button", { name: `${admin.common.delete} ${open.title}` }).click();
  await page.getByRole("button", { name: admin.common.confirmDelete.confirm }).click();
  await expect(page.getByText(admin.quiz.deletePlayed)).toBeVisible();
  expect(await e2eDb().quiz.count({ where: { id: open.id } })).toBe(1);
  expect(await e2eDb().quizAttempt.count({ where: { quizId: open.id } })).toBe(1);
  expect(await axeViolations(page)).toEqual([]);
});

// P2.4: every quiz screen (ready, playing, finished, leaderboard; signed out
// and in) fits every width from 360 to 1280 px, with no axe issues at 360 and
// 1280 px. It sets its own viewports, so only the desktop-last project runs it.
test("P2.4: the quiz screens fit every width", async ({ browser, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-last", "Sets its own viewports; desktop-last runs it.");
  test.setTimeout(240_000);
  const widths = [360, 375, 414, 768, 1024, 1280];
  type State = Exclude<BrowserContextOptions["storageState"], string | undefined>;
  const openAt = async (b: Browser, width: number, storageState?: State) => {
    const context = await b.newContext({
      viewport: { width, height: width <= 414 ? 800 : 768 },
      isMobile: width <= 414,
      hasTouch: width <= 414,
      storageState,
    });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    return { context, page };
  };
  const checkAll = async (paths: string[], state?: State, ready?: (page: Page) => Promise<void>) => {
    for (const width of widths) {
      const { context, page } = await openAt(browser, width, state);
      for (const path of paths) {
        await page.goto(path, { waitUntil: "load" });
        if (ready && path === detail) await ready(page);
        expect(await horizontalOverflow(page), `${path} at ${width}px`).toBe(0);
        if (width === 360 || width === 1280) {
          expect(await axeViolations(page), `${path} at ${width}px`).toEqual([]);
        }
      }
      await context.close();
    }
  };

  const { path: detail } = await openQuiz();
  // Signed out: the boxes, the open quiz and the leaderboard.
  await checkAll(["/quiz", detail, "/quiz/leaderboard"]);

  const setup = await openAt(browser, 1280);
  await signInAs(setup.page, baseURL!, { role: "user", name: "Meera Kulkarni" });
  const state = await setup.context.storageState();
  // Signed in, before starting.
  await checkAll(["/quiz", detail], state, (page) =>
    expect(page.getByRole("button", { name: quiz.start })).toBeVisible(),
  );

  // Playing (well inside the 5 minutes: this pass takes about a minute).
  await setup.page.goto(detail);
  await setup.page.getByRole("button", { name: quiz.start }).click();
  await expect(setup.page.getByRole("timer")).toBeVisible();
  for (let n = 1; n <= 10; n++) await answer(setup.page, n, n <= 6);
  await expect(setup.page.getByText(quiz.play.answered(10, 10))).toBeVisible();
  await checkAll([detail], state, (page) => expect(page.getByRole("timer")).toBeVisible());

  // Finished: the result and the review, and the leaderboard with the player in it.
  await setup.page.getByRole("button", { name: quiz.play.submit }).click();
  await expect(setup.page.getByRole("heading", { name: quiz.result.title })).toBeVisible();
  await setup.context.close();
  await checkAll(["/quiz", detail, "/quiz/leaderboard"], state, (page) =>
    expect(page.getByRole("heading", { name: quiz.result.title })).toBeVisible(),
  );
});
