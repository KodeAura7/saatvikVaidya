import { randomBytes } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { E2E_EMAIL_DOMAIN, e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Dr. Talk feed tabs, filters, saved collections, following and the
// identity layout (B8, B9), on phone and desktop. Every post carries a unique
// word, and the checks search for it, so parallel runs do not disturb each other.

const c = copy.feed;
const shot = (name: string) => `/tmp/sv-b8/${name}`;
// Parallel tests start in the same millisecond, so a random part keeps each test's word its own.
const uniqueWord = (project: string) => `Zq${Date.now()}${randomBytes(3).toString("hex")}${project}`;

/** An account made straight in the database (no sign-in). */
async function makeAuthor(
  userType: string,
  verificationStatus: "approved" | "pending" | "none",
  name: string,
  extra: { role?: "admin"; designation?: string } = {},
) {
  const db = e2eDb();
  const type = await db.userType.findUniqueOrThrow({ where: { key: userType } });
  const id = randomBytes(24).toString("base64url");
  await db.user.create({
    data: {
      id,
      name,
      email: `${id.slice(0, 12).toLowerCase()}@${E2E_EMAIL_DOMAIN}`,
      emailVerified: true,
      userTypeId: type.id,
      verificationStatus,
      role: extra.role ?? "user",
      adminRole: extra.role ? "content" : undefined,
      termsAcceptedAt: new Date(),
      ...(extra.designation && {
        professionalProfile: { create: { profileKind: "doctor", designation: extra.designation, draft: false } },
      }),
    },
  });
  return id;
}

async function makePost(authorId: string, title: string, topic = "general", extra: Record<string, unknown> = {}) {
  const db = e2eDb();
  const category = await db.threadCategory.findUniqueOrThrow({ where: { key: topic } });
  return db.thread.create({
    data: { authorId, categoryId: category.id, title, body: "A talk body that is long enough to be read.", ...extra },
  });
}

const feed = (page: Page) => page.getByRole("article");
const tabs = (page: Page) => page.getByRole("navigation", { name: c.tabsLabel });

async function search(page: Page, word: string) {
  const box = page.getByRole("searchbox", { name: c.searchLabel });
  await box.fill(word);
  await box.press("Enter");
  await expect(page).toHaveURL(new RegExp(`q=${word}`));
}

test("tabs, search, filters, active chips and Clear Filters", async ({ page, baseURL }, info) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const stamp = uniqueWord(info.project.name);
  const ayurveda = await makeAuthor("doctor", "approved", `Dr Asha ${stamp}`, { designation: "Panchakarma Consultant" });
  const unani = await makeAuthor("unani_doctor", "approved", `Dr Unani ${stamp}`);
  const student = await makeAuthor("student", "pending", `Student ${stamp}`);
  const aText = await makePost(ayurveda, `${stamp} ayurveda text`);
  await makePost(unani, `${stamp} unani question`, "ask-a-question");
  const answered = await makePost(ayurveda, `${stamp} answered question`, "ask-a-question");
  await makePost(student, `${stamp} student post`, "research-evidence");
  await e2eDb().threadReply.create({ data: { threadId: answered.id, authorId: unani, body: "A reply from a colleague." } });
  void aText;

  await signInAs(page, baseURL!, { role: "user" });
  await page.goto("/doctor-talk");

  // Layout order: banner, Saatvik Live, (no composer for a customer), tabs, search, filters, feed.
  const live = page.getByRole("link", { name: copy.v3.live });
  const tabBar = tabs(page);
  const searchBox = page.getByRole("search");
  const filtersToggle = page.getByText(c.filtersToggle(0), { exact: true });
  await expect(tabBar.getByRole("link", { name: c.tabs.for_you })).toHaveAttribute("aria-current", "page");
  await expect(tabBar.getByRole("link")).toHaveText([c.tabs.for_you, c.tabs.following, c.tabs.latest, c.tabs.questions, c.tabs.saved]);
  const boxes = await Promise.all([page.getByRole("heading", { name: copy.v3.title }), live, tabBar, searchBox, filtersToggle].map((l) => l.boundingBox()));
  const tops = boxes.map((box) => box!.y);
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  expect(await horizontalOverflow(page)).toBe(0);
  await page.screenshot({ path: shot(`feed-top-${info.project.name}.png`) });

  // Latest tab + search for our word: all four posts.
  await tabBar.getByRole("link", { name: c.tabs.latest }).click();
  await expect(page).toHaveURL(/feed=latest/);
  await search(page, stamp);
  await expect(feed(page)).toHaveCount(4);

  // Questions tab keeps the search and shows only Ask a Question posts; Unanswered narrows it.
  await tabBar.getByRole("link", { name: c.tabs.questions }).click();
  await expect(feed(page)).toHaveCount(2);
  await page.getByRole("link", { name: c.unanswered, exact: true }).first().click();
  await expect(feed(page)).toHaveCount(1);
  await expect(page.getByRole("article", { name: `${stamp} unani question` })).toBeVisible();
  await page.screenshot({ path: shot(`questions-${info.project.name}.png`) });

  // Latest again; open Filters and narrow by discipline, then apply.
  await tabBar.getByRole("link", { name: c.tabs.latest }).click();
  await expect(page).toHaveURL(/feed=latest/);
  // Filters carry across tabs: take Unanswered off with its chip.
  await page.getByRole("list", { name: c.activeLabel }).getByRole("link", { name: c.removeFilter(c.unanswered) }).click();
  await expect(feed(page)).toHaveCount(4);
  await page.getByText(c.filtersToggle(0), { exact: true }).click();
  const panel = page.getByRole("form", { name: c.filtersPanel });
  await expect(panel.getByText(c.groups.more)).toBeVisible();
  // More filters start collapsed.
  await expect(panel.getByRole("checkbox", { name: c.verified })).toBeHidden();
  await page.screenshot({ path: shot(`filters-open-${info.project.name}.png`) });
  await panel.getByLabel(c.groups.discipline).selectOption("unani");
  await panel.getByRole("button", { name: c.apply }).click();
  await expect(page).toHaveURL(/discipline=unani/);
  await expect(feed(page)).toHaveCount(1);
  await expect(page.getByRole("article", { name: `${stamp} unani question` })).toBeVisible();
  // Active filter chips are visible and removable.
  const chips = page.getByRole("list", { name: c.activeLabel });
  await expect(chips.getByRole("link", { name: c.removeFilter(c.disciplines.unani) })).toBeVisible();
  await page.screenshot({ path: shot(`chips-${info.project.name}.png`) });
  await chips.getByRole("link", { name: c.removeFilter(c.disciplines.unani) }).click();
  await expect(page).not.toHaveURL(/discipline/);
  await expect(feed(page)).toHaveCount(4);

  // Posted by Students / Interns + Verified Profiles Only (in More filters): nothing matches (student is pending).
  await page.getByText(c.filtersToggle(0), { exact: true }).click();
  await panel.getByLabel(c.groups.postedBy).selectOption("students");
  await panel.getByText(c.groups.more).click();
  await panel.getByRole("checkbox", { name: c.verified }).check();
  await panel.getByRole("button", { name: c.apply }).click();
  await expect(page).toHaveURL(/by=students/);
  await expect(page).toHaveURL(/verified=1/);
  await expect(feed(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: c.noMatchTitle })).toBeVisible();
  // Clear Filters empties the filters and the search.
  await page.getByRole("link", { name: c.clearFilters }).click();
  await expect(page).not.toHaveURL(/by=|verified|q=/);

  // Reset All clears every filter but stays on the tab.
  await page.goto("/doctor-talk?feed=latest&date=week&discipline=ayurveda&refs=1");
  await expect(page.getByText(c.filtersToggle(3), { exact: true })).toBeVisible();
  await page.getByRole("link", { name: c.reset }).click();
  await expect(page).toHaveURL(/\/doctor-talk\?feed=latest$/);

  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("Posted By Saatvik Vaidya Official, the official style and identity on posts and comments", async ({ page, baseURL }, info) => {
  await useFreshIp(page);
  const stamp = uniqueWord(info.project.name);
  const verified = await makeAuthor("doctor", "approved", `Dr Verified ${stamp}`, { designation: "Panchakarma Consultant" });
  const selfDeclared = await makeAuthor("yoga_doctor", "pending", `Yoga ${stamp}`);
  const staff = await makeAuthor("customer", "none", `Saatvik Team ${stamp}`, { role: "admin" });
  const vPost = await makePost(verified, `${stamp} verified post`);
  await makePost(selfDeclared, `${stamp} self declared post`);
  await makePost(staff, `${stamp} official post`);
  await e2eDb().threadReply.create({ data: { threadId: vPost.id, authorId: selfDeclared, body: "A comment from a yoga teacher." } });

  await signInAs(page, baseURL!, { role: "user" });
  await page.goto(`/doctor-talk?feed=latest&q=${stamp}`);
  await expect(feed(page)).toHaveCount(3);

  const verifiedCard = page.getByRole("article", { name: `${stamp} verified post` });
  await expect(verifiedCard.getByText("Ayurveda Doctor · Panchakarma Consultant")).toBeVisible();
  await expect(verifiedCard.getByRole("img", { name: copy.doctorBadge })).toBeVisible();
  await expect(verifiedCard.getByText(c.followTopicShort)).toHaveCount(0);
  await expect(verifiedCard.getByRole("button", { name: copy.people.followAction(`Dr Verified ${stamp}`) })).toBeVisible();

  const selfCard = page.getByRole("article", { name: `${stamp} self declared post` });
  await expect(selfCard.getByText("Yoga Teacher")).toBeVisible();
  await expect(selfCard.getByText(`(${copy.identity.selfDeclared})`)).toBeVisible();
  await expect(selfCard.getByRole("img", { name: /verified/i })).toHaveCount(0);

  const officialCard = page.getByRole("article", { name: `${stamp} official post` });
  await expect(officialCard.getByText(copy.identity.official).first()).toBeVisible();
  await expect(officialCard.getByText(copy.identity.officialBadge, { exact: true })).toBeVisible();
  await expect(officialCard).toHaveAttribute("data-official", "true");
  await page.screenshot({ path: shot(`identity-${info.project.name}.png`) });

  // Posted By: Saatvik Vaidya Official finds only the staff post.
  await page.goto(`/doctor-talk?feed=latest&q=${stamp}&by=official`);
  await expect(feed(page)).toHaveCount(1);
  await expect(page.getByRole("article", { name: `${stamp} official post` })).toBeVisible();

  // The same identity on a comment (opened from the post page).
  await page.goto(`/doctor-talk/${vPost.id}`);
  await expect(page.getByText("A comment from a yoga teacher.")).toBeVisible();
  await expect(page.getByText(/Yoga Teacher\s*\(self-declared\)/)).toBeVisible();
  await page.screenshot({ path: shot(`comments-${info.project.name}.png`) });
  const html = await page.content();
  expect(html).not.toContain(E2E_EMAIL_DOMAIN);
  expect(await axeViolations(page)).toEqual([]);
});

test("Following: suggestions first, then followed accounts and topics", async ({ page, baseURL }, info) => {
  await useFreshIp(page);
  const stamp = uniqueWord(info.project.name);
  const doctor = await makeAuthor("doctor", "approved", `Dr Follow ${stamp}`);
  const other = await makeAuthor("unani_doctor", "approved", `Dr Other ${stamp}`);
  await makePost(doctor, `${stamp} from the followed doctor`, "general");
  await makePost(other, `${stamp} in the followed topic`, "diet-lifestyle");
  await makePost(other, `${stamp} unrelated`, "general");

  await signInAs(page, baseURL!, { role: "user" });
  await page.goto("/doctor-talk?feed=following");
  // Nothing followed yet: suggestions of people and topics.
  await expect(page.getByRole("heading", { name: c.suggest.title })).toBeVisible();
  await expect(page.getByRole("heading", { name: c.suggest.topics })).toBeVisible();
  await page.screenshot({ path: shot(`suggestions-${info.project.name}.png`) });
  await page.getByRole("button", { name: c.followTopic("Diet & Lifestyle") }).click();
  // Following a topic: its posts appear, the others do not.
  await page.goto(`/doctor-talk?feed=following&q=${stamp}`);
  await expect(feed(page)).toHaveCount(1);
  await expect(page.getByRole("article", { name: `${stamp} in the followed topic` })).toBeVisible();

  // Following an account adds that account's posts.
  await page.goto(`/doctor-talk?feed=latest&q=${stamp}`);
  await page
    .getByRole("article", { name: `${stamp} from the followed doctor` })
    .getByRole("button", { name: copy.people.followAction(`Dr Follow ${stamp}`) })
    .click();
  await page.goto(`/doctor-talk?feed=following&q=${stamp}`);
  await expect(feed(page)).toHaveCount(2);
  await expect(page.getByRole("article", { name: `${stamp} unrelated` })).toHaveCount(0);

  // The topic can be followed and unfollowed from the topic filter.
  await page.goto(`/doctor-talk?feed=latest&category=diet-lifestyle&q=${stamp}`);
  await page.getByRole("button", { name: c.unfollowTopic("Diet & Lifestyle") }).click();
  await page.goto(`/doctor-talk?feed=following&q=${stamp}`);
  await expect(feed(page)).toHaveCount(1);
});

test("Saved: private bookmarks, named collections, move and remove", async ({ page, baseURL }, info) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const stamp = uniqueWord(info.project.name);
  const author = await makeAuthor("doctor", "approved", `Dr Saved ${stamp}`);
  await makePost(author, `${stamp} first`);
  await makePost(author, `${stamp} second`);
  await signInAs(page, baseURL!, { role: "user" });
  await page.goto(`/doctor-talk?feed=latest&q=${stamp}`);

  for (const title of [`${stamp} first`, `${stamp} second`]) {
    await page.getByRole("article", { name: title }).getByRole("button", { name: copy.save.saveAction }).click();
    await expect(page.getByRole("article", { name: title }).getByRole("button", { name: copy.save.unsaveAction })).toBeVisible();
  }
  await tabs(page).getByRole("link", { name: c.tabs.saved }).click();
  await expect(page).toHaveURL(/feed=saved/);
  await search(page, stamp);
  await expect(feed(page)).toHaveCount(2);

  // Make a collection and move one post in.
  const bar = page.getByRole("region", { name: copy.collections.heading });
  await bar.getByLabel(copy.collections.nameLabel).fill("Panchakarma notes");
  await bar.getByRole("button", { name: copy.collections.create }).click();
  await expect(page).toHaveURL(/collection=\d+/);
  await expect(page.getByRole("region", { name: copy.collections.heading }).getByRole("link", { name: /Panchakarma notes/ })).toHaveAttribute("aria-current", "page");
  // A duplicate name says so.
  await page.getByRole("region", { name: copy.collections.heading }).getByLabel(copy.collections.nameLabel).fill("panchakarma notes");
  await page.getByRole("region", { name: copy.collections.heading }).getByRole("button", { name: copy.collections.create }).click();
  await expect(page.getByRole("alert").filter({ hasText: copy.collections.errors.exists })).toBeVisible();

  await page.goto(`/doctor-talk?feed=saved&q=${stamp}`);
  const first = page.getByRole("article", { name: `${stamp} first` });
  await first.getByLabel(copy.collections.moveLabel).selectOption({ label: "Panchakarma notes" });
  await first.getByRole("button", { name: copy.collections.move, exact: true }).click();
  await expect(page).toHaveURL(/feed=saved/);
  await page.screenshot({ path: shot(`saved-${info.project.name}.png`) });

  // Filter by the collection, then by "not in a collection".
  await page.getByRole("region", { name: copy.collections.heading }).getByRole("link", { name: /Panchakarma notes/ }).click();
  await expect(feed(page)).toHaveCount(1);
  await expect(page.getByRole("article", { name: `${stamp} first` })).toBeVisible();
  await page.getByRole("region", { name: copy.collections.heading }).getByRole("link", { name: new RegExp(copy.collections.unfiled) }).click();
  await expect(feed(page)).toHaveCount(1);
  await expect(page.getByRole("article", { name: `${stamp} second` })).toBeVisible();

  // Remove a save: it leaves Saved.
  await page.getByRole("article", { name: `${stamp} second` }).getByRole("button", { name: copy.save.unsaveAction }).click();
  await expect(feed(page)).toHaveCount(0);

  // Delete the collection: the saved post stays saved.
  await page.goto(`/doctor-talk?feed=saved&q=${stamp}`);
  await page.getByRole("region", { name: copy.collections.heading }).getByRole("link", { name: /Panchakarma notes/ }).click();
  await page.getByRole("button", { name: copy.collections.deleteAction("Panchakarma notes") }).click();
  await expect(page).toHaveURL(/feed=saved$/);
  await page.goto(`/doctor-talk?feed=saved&q=${stamp}`);
  await expect(feed(page)).toHaveCount(1);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("returning from a profile restores the search, filters and scroll position", async ({ page, baseURL }, info) => {
  await useFreshIp(page);
  const stamp = uniqueWord(info.project.name);
  const author = await makeAuthor("doctor", "approved", `Dr Scroll ${stamp}`);
  const base = Date.now() - 3600_000;
  for (let n = 0; n < 24; n++) {
    await makePost(author, `${stamp} post ${String(n).padStart(2, "0")}`, "general", { createdAt: new Date(base - n * 1000) });
  }
  await signInAs(page, baseURL!, { role: "user" });
  await page.goto(`/doctor-talk?feed=latest&q=${stamp}&date=week&sort=latest`);
  await expect(feed(page)).toHaveCount(20);
  // Load the second page, then scroll down to a card from it.
  await page.getByRole("link", { name: copy.loadMore.button }).click();
  await expect(feed(page)).toHaveCount(24);
  const last = page.getByRole("article", { name: `${stamp} post 23` });
  await last.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(1000);

  // Leave for the author's profile, then come back.
  await last.locator('a[href^="/doctor-talk/people/"]').click();
  await expect(page).toHaveURL(/\/doctor-talk\/people\//);
  await page.goBack();
  await expect(page).toHaveURL(/date=week/);
  // The same search and filter, the same number of posts, the same place.
  await expect(feed(page)).toHaveCount(24);
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 15_000 }).toBeGreaterThan(before - 200);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(before + 200);
  await expect(page.getByRole("searchbox", { name: c.searchLabel })).toHaveValue(stamp);
  await expect(page.getByRole("list", { name: c.activeLabel }).getByRole("link", { name: c.removeFilter(c.dates.week) })).toBeVisible();
});

test("visitors get no personal tabs or personal data", async ({ page }, info) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  await page.goto("/doctor-talk");
  const bar = page.getByRole("navigation", { name: c.tabsLabel });
  await expect(bar.getByRole("button")).toHaveText([c.tabs.for_you, c.tabs.following, c.tabs.latest, c.tabs.questions, c.tabs.saved]);
  await expect(bar.getByRole("button", { name: c.tabs.latest })).toHaveAttribute("aria-pressed", "true");
  // No search or filters panel, no ranking reason, no Save button.
  await expect(page.getByRole("search")).toHaveCount(0);
  await expect(page.getByText(c.filtersToggle(0), { exact: true })).toHaveCount(0);
  await expect(page.locator("[data-why]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: copy.save.saveAction })).toHaveCount(0);
  // A personal tab opens sign-up.
  await bar.getByRole("button", { name: c.tabs.for_you }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // A direct address for a personal tab still shows the visitor view.
  await page.goto("/doctor-talk?feed=saved&collection=1");
  await expect(page.getByRole("navigation", { name: c.tabsLabel }).getByRole("button", { name: c.tabs.latest })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: shot(`visitor-${info.project.name}.png`) });
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
});
