import { randomInt } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { catalogue } from "../../src/content/catalogue";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Site search by category (like a social app's search tabs): All, Influencers, Products,
// Courses, eBooks and Dr. Talk. Dr. Talk is searched only when signed in.
// Courses this spec makes have an "e2e-" key and are removed by cleanup.ts;
// the thread goes with its E2E account.

const copy = catalogue.search;
const token = () => `${Date.now().toString(36)}${randomInt(1000)}`;
const tabs = (page: Page) => page.getByRole("navigation", { name: copy.tabsLabel });

test("search groups results by category in tabs", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const db = e2eDb();
  const word = `tabfind${token()}`;
  await db.courseTeaser.create({
    data: {
      key: `${E2E_CONTENT_PREFIX}search-${token()}`,
      tag: "Beginner",
      title: `Nadi pariksha ${word}`,
      body: "A course made by the search e2e test.",
      metaLabel: "Duration",
      metaValue: "3 days",
      linkLabel: "Details",
      instructor: "Dr. E2E Search",
    },
  });

  // Signed out: courses are found; Dr. Talk asks to sign in, with no count.
  await page.goto(`/search?q=${word}`);
  await expect(tabs(page).getByRole("link", { name: copy.tabs.all })).toHaveAttribute("aria-current", "page");
  await expect(tabs(page).getByRole("link", { name: copy.tabCount(copy.tabs.products, 0) })).toBeVisible();
  await expect(tabs(page).getByRole("link", { name: copy.tabCount(copy.tabs.courses, 1) })).toBeVisible();
  await expect(tabs(page).getByRole("link", { name: copy.tabs.threads, exact: true })).toBeVisible();
  const courses = page.getByRole("list", { name: copy.countFor(1, "course", "courses", word) });
  await expect(courses.getByRole("link", { name: new RegExp(`Nadi pariksha ${word}`) })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  await tabs(page).getByRole("link", { name: copy.tabs.threads, exact: true }).click();
  await expect(page).toHaveURL(`/search?q=${word}&type=threads`);
  await expect(page.getByRole("heading", { name: copy.threadsSignIn.title })).toBeVisible();

  // Signed in: a thread by a member whose name has the word is found too.
  const user = await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name: `Dr E2E ${word}`,
  });
  await db.thread.create({
    data: { authorId: user.id, title: "Managing acidity", body: "What works for you in practice?" },
  });
  await page.goto(`/search?q=${word}`);
  await expect(tabs(page).getByRole("link", { name: copy.tabCount(copy.tabs.threads, 1) })).toBeVisible();
  // The verified doctor is an influencer, and their card opens their profile.
  await expect(tabs(page).getByRole("link", { name: copy.tabCount(copy.tabs.influencers, 1) })).toBeVisible();
  await expect(page.getByRole("heading", { name: copy.tabs.influencers, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: copy.tabs.threads, exact: true })).toBeVisible();

  await tabs(page).getByRole("link", { name: copy.tabCount(copy.tabs.threads, 1) }).click();
  await expect(page.getByRole("heading", { name: copy.countFor(1, "discussion", "discussions", word) })).toBeVisible();
  // The search field keeps the tab when searching again.
  const field = page.getByRole("main").getByRole("searchbox", { name: copy.label });
  await field.fill(`acidity ${word}`);
  await field.press("Enter");
  await expect(page).toHaveURL(/type=threads/);
  await page.getByRole("link", { name: /Managing acidity/ }).click();
  await expect(page).toHaveURL(/\/doctor-talk\/\d+$/);

  await page.goto(`/search?q=${word}&type=influencers`);
  await expect(page.getByRole("heading", { name: copy.countFor(1, "influencer", "influencers", word) })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole("list", { name: copy.countFor(1, "influencer", "influencers", word) }).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/doctor-talk/people/`));

  // An empty tab says so and offers its own list.
  await page.goto(`/search?q=${word}&type=ebooks`);
  await expect(page.getByRole("heading", { name: copy.emptyTab.title("eBooks", word) })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(errors).toEqual([]);
});
