import { randomBytes, randomInt } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { learning } from "../../src/content/learning";
import { e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// The /courses tabs: Courses (with "Create a course"), My classroom, Saatvik
// Live, Ebooks & resources (search and filters) and Past batches & feedback.
// Rows made here start "e2e-" and tests/e2e/cleanup.ts removes them.

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

const tabs = learning.tabs;

async function checkPage(page: Page, errors: string[]) {
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
}

async function openTab(page: Page, name: string) {
  const nav = page.getByRole("navigation", { name: tabs.label });
  await nav.getByRole("link", { name }).click();
  await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
}

/** A listed course with a paid enrolment for `userId`, made in the database. */
async function enrolledCourse(userId: string) {
  const db = e2eDb();
  const suffix = `${Date.now().toString(36)}${randomInt(1000)}`;
  const course = await db.courseTeaser.create({
    data: {
      key: `e2e-tabs-${suffix}`,
      tag: "Panchakarma",
      title: `E2E Tabs Course ${suffix}`,
      body: "Four sessions.",
      metaLabel: "Format",
      metaValue: "Online",
      linkLabel: "View course",
      pricePaise: 99_900,
    },
  });
  const now = new Date();
  await db.order.create({
    data: {
      id: randomBytes(16).toString("base64url"),
      number: `SV-E2E${randomBytes(4).toString("hex").toUpperCase()}`.slice(0, 20),
      userId,
      checkoutKey: crypto.randomUUID(),
      status: "paid",
      shipName: "Asha Rao",
      shipPhone: "+919876543210",
      shipLine1: "Flat 4, Shanti Apartments",
      shipCity: "Pune",
      shipState: "MH",
      shipPincode: "411001",
      subtotalPaise: 99_900,
      taxPaise: 15_239,
      shippingPaise: 0,
      totalPaise: 99_900,
      paidAt: now,
      items: {
        create: {
          kind: "course",
          courseId: course.id,
          productSlug: course.key,
          productName: course.title,
          packSize: "Online course",
          hsnCode: "999293",
          gstRate: 18,
          mrpPaise: 99_900,
          unitPaise: 99_900,
          priceTier: "mrp",
          quantity: 1,
          lineTotalPaise: 99_900,
          taxPaise: 15_239,
        },
      },
    },
  });
  return course;
}

test("visitors see the tabs, search resources and are asked to sign in for the classroom", async ({ page }) => {
  const errors = collectErrors(page);
  const db = e2eDb();
  const key = `e2e-res-${Date.now().toString(36)}${randomInt(1000)}`;
  const title = `E2E Renal diet chart ${key}`;
  const topic = `E2E Kidney ${key}`;
  await db.learningResource.create({
    data: { key, title, url: "https://example.test/renal.pdf", resourceType: "pdf", topic, sortOrder: 1 },
  });

  await page.goto("/courses");
  const nav = page.getByRole("navigation", { name: tabs.label });
  await expect(nav.getByRole("link", { name: tabs.courses })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link")).toHaveCount(5);
  await expect(page.getByText("Teach on Saatvik")).toHaveCount(0);
  await expect(page.getByRole("link", { name: learning.createCourse })).toBeVisible();
  await checkPage(page, errors);

  await openTab(page, tabs.classroom);
  await expect(page.getByRole("heading", { name: learning.classroom.signedOutTitle })).toBeVisible();
  await expect(page.getByRole("link", { name: learning.classroom.signIn })).toBeVisible();
  await checkPage(page, errors);

  await openTab(page, tabs.live);
  await expect(page.getByRole("heading", { level: 2, name: learning.live.title })).toBeVisible();
  await checkPage(page, errors);

  await openTab(page, tabs.resources);
  const list = page.getByRole("list", { name: learning.resources.listLabel });
  await expect(list.getByText(title)).toBeVisible();
  await checkPage(page, errors);
  // Search narrows the list; the address keeps it.
  await page.getByRole("searchbox", { name: learning.resources.searchLabel }).fill(`renal ${key}`);
  await page.getByRole("search").getByRole("button", { name: learning.resources.search }).click();
  await expect(page).toHaveURL(/tab=resources&q=renal/);
  await expect(list.getByRole("listitem")).toHaveCount(1);
  const link = list.getByRole("link", { name: new RegExp(`Download: ${title}`) });
  await expect(link).toHaveAttribute("href", "https://example.test/renal.pdf");
  await expect(link).toHaveAttribute("target", "_blank");
  // A type that doesn't match shows the no-match note, and Clear brings all back.
  await page.getByLabel(learning.resources.typeLabel).selectOption({ label: learning.resources.types.video });
  await page.getByRole("search").getByRole("button", { name: learning.resources.search }).click();
  await expect(page.getByText(learning.resources.noMatch)).toBeVisible();
  await page.getByRole("link", { name: learning.resources.clear }).click();
  await expect(page).toHaveURL(/\/courses\?tab=resources$/);
  await expect(page.getByLabel(learning.resources.typeLabel)).toHaveValue("");
  // Topic filter.
  await page.getByLabel(learning.resources.topicLabel).selectOption({ label: topic });
  await page.getByRole("search").getByRole("button", { name: learning.resources.search }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await checkPage(page, errors);

  await openTab(page, tabs.batches);
  await expect(page.getByRole("heading", { level: 3, name: learning.batches.batchesTitle })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: learning.batches.feedbackTitle })).toBeVisible();
  await checkPage(page, errors);
});

test("a learner sees their course in My classroom, gives feedback, and it shows under Past batches", async ({
  page,
  baseURL,
}) => {
  test.slow();
  await useFreshIp(page);
  const errors = collectErrors(page);
  const { id } = await signInAs(page, baseURL!, { role: "user", name: "E2E Meena Learner" });
  const course = await enrolledCourse(id);

  // A buyer has no "Create a course" button.
  await page.goto("/courses?tab=classroom");
  await expect(page.getByRole("link", { name: learning.createCourse })).toHaveCount(0);
  const card = page.getByRole("article", { name: course.title });
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: learning.classroom.open })).toHaveAttribute("href", `/courses/${course.key}`);
  await checkPage(page, errors);

  await card.getByText(learning.classroom.giveFeedback).click();
  await card.getByLabel(learning.feedbackForm.rating).selectOption("4");
  await card.getByLabel(learning.feedbackForm.comment).fill("short");
  await card.getByRole("button", { name: learning.feedbackForm.submit }).click();
  await expect(card.getByText(learning.feedbackForm.errors.comment)).toBeVisible();
  await checkPage(page, errors);
  const comment = "Clear diet protocols I now use with kidney patients.";
  await card.getByLabel(learning.feedbackForm.comment).fill(comment);
  await card.getByRole("button", { name: learning.feedbackForm.submit }).click();
  await expect(card.getByText(learning.feedbackForm.saved)).toBeVisible();

  await page.goto(`/courses?tab=batches&course=${course.key}`);
  await expect(page.getByText(comment)).toBeVisible();
  await expect(page.getByRole("img", { name: learning.batches.stars(4) })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: comment }).getByText("E2E L.", { exact: true })).toBeVisible();
  await expect(page.getByText("E2E Meena Learner")).toHaveCount(0);
  const archive = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: course.title }) });
  await archive.getByText(learning.batches.learners(1)).click();
  await expect(archive.getByText("E2E L.", { exact: true })).toBeVisible();
  await checkPage(page, errors);
});

test("a doctor sees Create a course, which opens the course area", async ({ page, baseURL }) => {
  await useFreshIp(page);
  await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
  await page.goto("/courses");
  await page.getByRole("link", { name: learning.createCourse }).click();
  await expect(page).toHaveURL(/\/doctor\/courses$/);
});

test("staff hide learner feedback in the admin", async ({ page, baseURL, browser }) => {
  test.slow();
  await useFreshIp(page);
  const { id } = await signInAs(page, baseURL!, { role: "user", name: "E2E Ravi Learner" });
  const course = await enrolledCourse(id);
  const comment = `E2E hide me ${course.key}`;
  await e2eDb().courseFeedback.create({ data: { courseId: course.id, userId: id, rating: 2, comment } });

  const staff = await browser.newContext({ baseURL });
  const staffPage = await staff.newPage();
  const errors = collectErrors(staffPage);
  await signInAs(staffPage, baseURL!, { role: "admin", adminRole: "content" });
  await staffPage.goto("/admin/content/course-feedback");
  await staffPage.getByRole("button", { name: `${learning.admin.hide}: E2E Ravi Learner, ${course.title}` }).click();
  await expect(staffPage.getByText(learning.admin.hiddenNotice)).toBeVisible();
  expect(await horizontalOverflow(staffPage)).toBeLessThanOrEqual(0);
  expect(await axeViolations(staffPage)).toEqual([]);
  expect(errors).toEqual([]);
  await staff.close();

  await page.goto(`/courses?tab=batches&course=${course.key}`);
  await expect(page.getByText(comment)).toHaveCount(0);
});
