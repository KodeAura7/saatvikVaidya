import { randomInt } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { catalogue } from "../../src/content/catalogue";
import { share } from "../../src/content/share";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// C2 and C5: the seven search tabs, the All tab's grouping, the Dr. Talk
// "Search all" link, and what a crawler (no cookies, no script) is given for
// public and restricted post pages.

const copy = catalogue.search;
const token = () => `${Date.now().toString(36)}${randomInt(1000)}`;
const tabs = (page: Page) => page.getByRole("navigation", { name: copy.tabsLabel });
const meta = (html: string, property: string) =>
  html.match(new RegExp(`<meta[^>]+(?:property|name)="${property}"[^>]+content="([^"]*)"`, "i"))?.[1] ??
  html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${property}"`, "i"))?.[1] ??
  null;

test("search shows the seven tabs and groups All by section", async ({ page }) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const db = e2eDb();
  const word = `unifind${token()}`;
  await db.courseTeaser.create({
    data: {
      key: `${E2E_CONTENT_PREFIX}usearch-${token()}`,
      tag: "Beginner",
      title: `Course ${word}`,
      body: "A course made by the universal search e2e test.",
      metaLabel: "Duration",
      metaValue: "3 days",
      linkLabel: "Details",
    },
  });
  await db.ebook.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}usearch-${token()}`,
      title: `Book ${word}`,
      author: "Vaidya E2E",
      description: "A book made by the universal search e2e test.",
      isFree: true,
    },
  });

  await page.goto(`/search?q=${word}`);
  await expect(page.getByRole("searchbox", { name: copy.label })).toHaveAttribute("placeholder", copy.placeholder);
  for (const name of Object.values(copy.tabs)) {
    await expect(tabs(page).getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await expect(tabs(page).getByRole("link", { name: copy.tabs.all })).toHaveAttribute("aria-current", "page");
  // All: one titled group per kind.
  await expect(page.getByRole("heading", { name: copy.sections.courses, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: copy.sections.ebooks, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: copy.sections.posts, exact: true })).toHaveCount(0);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  await tabs(page).getByRole("link", { name: copy.tabCount(copy.tabs.books, 1) }).click();
  await expect(page).toHaveURL(`/search?q=${word}&type=books`);
  await expect(page.getByRole("heading", { name: copy.countFor(1, "book", "books", word) })).toBeVisible();
  await page.goto(`/search?q=${word}&type=videos`);
  await expect(page.getByRole("heading", { name: copy.emptyTab.title("videos", word) })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(errors).toEqual([]);
});

test("Dr. Talk's search-all link carries the words to universal search", async ({ page, baseURL }) => {
  await useFreshIp(page);
  await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
  await page.goto("/doctor-talk?q=triphala");
  await page.getByRole("link", { name: "Search all Saatvik Vaidya" }).click();
  await expect(page).toHaveURL("/search?q=triphala");
});

test("crawlers get the safe card for public posts and a generic one otherwise", async ({ page, baseURL, request }) => {
  await useFreshIp(page);
  const db = e2eDb();
  const word = `pv${token()}`;
  const author = await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
  const publicPost = await db.thread.create({
    data: {
      authorId: author.id,
      title: `Triphala dose ${word}`,
      body: "Patient name: Ramesh Kumar, call 9876543210, mail ramesh@example.com. Works well in practice.",
    },
  });
  const restricted = await db.thread.create({
    data: { authorId: author.id, title: `Secret case ${word}`, body: "Hidden clinical details", visibility: "restricted" },
  });
  const held = await db.thread.create({
    data: { authorId: author.id, title: `Held post ${word}`, body: "Hidden held details", status: "under_review" },
  });

  // A crawler: no cookies, no script. It must get the page itself, not a redirect.
  const fetchPost = (id: number) => request.get(`/doctor-talk/${id}`, { maxRedirects: 0, headers: { cookie: "" } });
  const ok = await fetchPost(publicPost.id);
  expect(ok.status()).toBe(200);
  const html = await ok.text();
  expect(meta(html, "og:title")).toContain(`Triphala dose ${word}`);
  expect(meta(html, "og:description")).toContain("Works well in practice");
  expect(meta(html, "og:image")).toContain("/brand/share");
  expect(meta(html, "twitter:card")).toBe("summary_large_image");
  for (const leak of ["Ramesh", "9876543210", "example.com"]) {
    expect(meta(html, "og:description")).not.toContain(leak);
  }

  for (const [post, secret] of [
    [restricted, "Secret case"],
    [held, "Held post"],
  ] as const) {
    const res = await fetchPost(post.id);
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(meta(body, "og:title")).toBe(share.preview.genericTitle);
    expect(meta(body, "og:description")).toBe(share.preview.genericDescription);
    expect(meta(body, "robots")).toContain("noindex");
    expect(body).not.toContain(secret);
    expect(body).not.toContain("Hidden clinical details");
    expect(body).not.toContain("Hidden held details");
  }
});

test("a signed-out visitor to a restricted post is asked to sign in and returns to it", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const db = e2eDb();
  const author = await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
  const restricted = await db.thread.create({
    data: { authorId: author.id, title: `Closed case ${token()}`, body: "Hidden clinical details", visibility: "restricted" },
  });
  await page.context().clearCookies();
  await page.goto(`/doctor-talk/${restricted.id}`);
  await expect(page.getByText("Hidden clinical details")).toHaveCount(0);
  const signIn = page.getByRole("link", { name: /sign in/i }).first();
  await expect(signIn).toHaveAttribute("href", new RegExp(encodeURIComponent(`/doctor-talk/${restricted.id}`)));
  expect(await horizontalOverflow(page)).toBe(0);
});
