import { test, expect, type Page } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { reportReasons } from "../../src/lib/threads";
import { e2eDb, freshIp, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Dr. Talk (spec B1, B4, B6, B7, B3): the visitor gate, who may publish,
// reporting with a reason and a private note, closing comments, and a
// reviewer's decision on a post. Everything is made through the database and
// removed with the e2e accounts (cleanup.ts), on phone and desktop.

async function makeAuthor(page: Page, baseURL: string, name: string) {
  return signInAs(page, baseURL, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name,
  });
}

async function makeTalk(authorId: string, title: string, body = "A question for the colleagues.") {
  return e2eDb().thread.create({ data: { authorId, title, body } });
}

test("visitors read three full posts, then blurred ones with Join the Conversation", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const author = await makeAuthor(page, baseURL!, "Dr E2E Gate");
  const stamp = Date.now();
  for (let i = 1; i <= 5; i++) {
    await makeTalk(author.id, `E2E gate talk ${stamp} ${i}`, `Full text of gate talk ${i} ${"x".repeat(60)}`);
  }
  await page.context().clearCookies();

  await page.goto("/doctor-talk");
  const full = page.locator('article.ds-card:not([data-testid="blurred-post"])');
  await expect(full).toHaveCount(3);
  const blurred = page.getByTestId("blurred-post");
  expect(await blurred.count()).toBeGreaterThan(0);
  await expect(page.getByText(copy.v3.gateTitle)).toBeVisible();
  const create = page.getByRole("link", { name: copy.v3.gateCreate });
  const signIn = page.getByRole("link", { name: copy.v3.gateSignIn });
  await expect(create).toHaveAttribute("href", /auth=sign-up&next=%2Fdoctor-talk$/);
  await expect(signIn).toHaveAttribute("href", /auth=sign-in&next=%2Fdoctor-talk$/);

  // The whole text of a blurred post is not in the page at all.
  const html = await page.content();
  expect(html).not.toContain("x".repeat(60) + "x".repeat(30));
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // A post beyond the three is only a teaser on its own page; Sign In returns to it.
  const beyond = await e2eDb().thread.findFirstOrThrow({
    where: { title: `E2E gate talk ${stamp} 1` },
    select: { id: true },
  });
  await page.goto(`/doctor-talk/${beyond.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  await expect(page.getByRole("link", { name: copy.v3.gateSignIn })).toHaveAttribute(
    "href",
    new RegExp(`next=%2Fdoctor-talk%2F${beyond.id}$`),
  );
  await page.getByRole("link", { name: copy.v3.gateCreate }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a member without publishing rights comments and reports, with no composer", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const author = await makeAuthor(page, baseURL!, "Dr E2E Reported");
  const title = `E2E report ${Date.now()}`;
  const talk = await makeTalk(author.id, title);
  await page.context().clearCookies();
  const reader = await signInAs(page, baseURL!, {
    role: "user",
    userType: "pharmacy",
    verificationStatus: "approved",
    name: "E2E Pharmacist",
  });

  await page.goto("/doctor-talk");
  await expect(page.getByRole("button", { name: copy.composer.prompt })).toHaveCount(0);
  await expect(page.getByRole("link", { name: copy.completeProfile.cta })).toBeVisible();

  await page.goto(`/doctor-talk/${talk.id}`);
  await page.getByLabel(copy.reply.label).fill("A pharmacist's comment.");
  await page.getByRole("button", { name: copy.reply.submit, exact: true }).click();
  await expect(page.getByText("A pharmacist's comment.")).toBeVisible();

  // Report: the 15 reasons in order, an optional private note.
  await page.getByRole("button", { name: copy.menu.open }).click();
  await page.getByRole("button", { name: copy.menu.report }).click();
  const dialog = page.getByRole("dialog");
  const options = await dialog.getByLabel(copy.menu.reason).locator("option").allTextContents();
  expect(options).toEqual([...reportReasons]);
  await dialog.getByLabel(copy.menu.reason).selectOption("Patient Privacy Violation");
  await dialog.getByLabel(copy.reportContext.label).fill("Shows a patient name in the picture.");
  await dialog.getByRole("button", { name: copy.menu.send }).click();
  await expect(dialog.getByText(copy.menu.reported)).toBeVisible();
  const saved = await e2eDb().threadReport.findFirstOrThrow({
    where: { threadId: talk.id, reporterId: reader.id },
  });
  expect(saved).toMatchObject({
    reason: "Patient Privacy Violation",
    context: "Shows a patient name in the picture.",
    status: "open",
  });
  // A report only queues the post: it is still published and visible.
  expect((await e2eDb().thread.findUniqueOrThrow({ where: { id: talk.id } })).status).toBe("published");
  expect(await axeViolations(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toBe(0);

  // The author never sees who reported.
  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved", name: "Dr E2E Other" });
  await page.goto(`/doctor-talk/${talk.id}`);
  await expect(page.getByText("Shows a patient name")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the author closes comments: replies stay readable and the box says so", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const author = await makeAuthor(page, baseURL!, "Dr E2E Closer");
  const title = `E2E closed ${Date.now()}`;
  const talk = await makeTalk(author.id, title);
  await e2eDb().threadReply.create({ data: { threadId: talk.id, authorId: author.id, body: "An earlier reply." } });

  await page.goto(`/doctor-talk/${talk.id}`);
  await page.getByRole("button", { name: copy.menu.open }).click();
  await page.getByRole("button", { name: copy.comments.close }).click();
  await expect(page.getByText(copy.comments.closed)).toBeVisible();
  await expect(page.getByLabel(copy.reply.label)).toHaveCount(0);
  await expect(page.getByText("An earlier reply.")).toBeVisible();

  // Another member sees the same, and a direct request is refused.
  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "user", name: "E2E Late Reader" });
  await page.goto(`/doctor-talk/${talk.id}`);
  await expect(page.getByText(copy.comments.closed)).toBeVisible();
  await expect(page.getByText("An earlier reply.")).toBeVisible();
  const refused = await page.request.get(`/api/threads/${talk.id}/replies`);
  expect((await refused.json()).canReply).toBe(false);
  expect(errors).toEqual([]);
});

test("a reviewer's decision holds a post: only the author sees it, with the reason", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const author = await makeAuthor(page, baseURL!, "Dr E2E Held");
  const title = `E2E held ${Date.now()}`;
  const talk = await makeTalk(author.id, title);
  await page.context().clearCookies();
  const reviewer = await signInAs(page, baseURL!, { role: "admin", adminRole: "content", name: "E2E Reviewer" });

  await page.goto("/admin/content/talk-reports");
  const row = page.getByRole("row").filter({ hasText: title });
  // A report is not needed to review, but the queue lists reported posts: make one.
  await e2eDb().threadReport.create({
    data: {
      threadId: talk.id,
      reporterId: reviewer.id,
      reason: "Other",
    },
  });
  await page.reload();
  await row.getByLabel(copy.reports.decision.reason).fill("Shows a patient name");
  await row.getByRole("button", { name: new RegExp(`^${copy.reports.decision.not_published}`) }).click();
  await expect(page.getByText(copy.reports.notices.reviewed).first()).toBeVisible();
  const held = await e2eDb().thread.findUniqueOrThrow({ where: { id: talk.id } });
  expect(held).toMatchObject({ status: "not_published", statusReason: "Shows a patient name" });
  expect(await e2eDb().threadReview.count({ where: { threadId: talk.id, decision: "not_published" } })).toBe(1);

  // A stranger gets a 404 and the feed leaves it out.
  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "user", name: "E2E Stranger" });
  expect((await page.request.get(`/doctor-talk/${talk.id}`)).status()).toBe(404);
  await page.goto("/doctor-talk");
  await expect(page.getByRole("article", { name: title })).toHaveCount(0);

  // The author sees the decision and the reason, and can appeal once.
  await page.context().clearCookies();
  await page.request.post("/api/auth/sign-in/email", {
    headers: { origin: baseURL!, "x-forwarded-for": freshIp() },
    data: { email: author.email, password: author.password },
  });
  await page.goto(`/doctor-talk/${talk.id}`);
  await expect(page.getByRole("heading", { name: copy.held.status.not_published })).toBeVisible();
  await expect(page.getByText("Shows a patient name").first()).toBeVisible();
  await page.getByText(copy.held.appeal, { exact: true }).click();
  await page.getByLabel(copy.held.appealLabel).fill("The picture is anonymised, please check again.");
  await page.getByRole("button", { name: copy.held.appealSend }).click();
  // The page refreshes with the appeal recorded: it cannot be sent twice.
  await expect(page.getByText(copy.held.appealUsed)).toBeVisible();
  expect((await e2eDb().thread.findUniqueOrThrow({ where: { id: talk.id } })).appealStatus).toBe("pending");
  expect(await axeViolations(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(errors).toEqual([]);
});
