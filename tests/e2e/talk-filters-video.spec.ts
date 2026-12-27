import { test, expect } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";
import { openComposer } from "./talk-helpers";

// Dr. Talk's filter panel (Latest / Following / Saved, search, topic and
// format), saving a talk for later, and shared videos playing inside the talk.

test("a member searches, filters by format and saves a talk", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const db = e2eDb();
  const stamp = Date.now();
  const doctor = await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
  });
  const word = `Zq${stamp}`;
  await db.thread.create({
    data: { authorId: doctor.id, title: `E2E ${word} text talk`, body: "A plain talk to search for." },
  });
  await db.thread.create({
    data: {
      authorId: doctor.id,
      title: `E2E ${word} poll talk`,
      body: "Which do you prefer?",
      pollOptions: { create: [{ label: "A", position: 0 }, { label: "B", position: 1 }] },
    },
  });

  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "user" });
  await page.goto("/doctor-talk");

  const tabs = page.getByRole("navigation", { name: copy.feed.tabsLabel });
  await expect(tabs.getByRole("link", { name: copy.feed.tabs.for_you })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: copy.feed.tabs.saved })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // Search finds both talks, in any case.
  const search = page.getByRole("searchbox", { name: copy.feed.searchLabel });
  await search.fill(word.toLowerCase());
  await search.press("Enter");
  await expect(page).toHaveURL(new RegExp(`q=${word.toLowerCase()}`));
  await expect(page.getByRole("article")).toHaveCount(2);

  // Content Type "Poll" (in More filters) narrows it to the poll, keeping the search.
  await page.getByText(copy.feed.filtersToggle(0), { exact: true }).click();
  const panel = page.getByRole("form", { name: copy.feed.filtersPanel });
  await panel.getByText(copy.feed.groups.more).click();
  await panel.getByRole("radio", { name: copy.filters.formats.poll }).check();
  await panel.getByRole("button", { name: copy.feed.apply }).click();
  await expect(page).toHaveURL(/format=poll/);
  await expect(page.getByRole("article")).toHaveCount(1);
  const pollTalk = page.getByRole("article", { name: `E2E ${word} poll talk` });
  await expect(pollTalk).toBeVisible();

  // Save it, then find it under Saved.
  await pollTalk.getByRole("button", { name: copy.save.saveAction }).click();
  await expect(pollTalk.getByRole("button", { name: copy.save.unsaveAction })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await tabs.getByRole("link", { name: copy.feed.tabs.saved }).click();
  await expect(page).toHaveURL(/feed=saved/);
  await expect(page.getByRole("article", { name: `E2E ${word} poll talk` })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a shared YouTube video plays inside the talk", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const db = e2eDb();
  const doctor = await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
  });
  const title = `E2E video talk ${Date.now()}`;
  const thread = await db.thread.create({
    data: {
      authorId: doctor.id,
      title,
      body: "Watch this talk on Ayurveda.",
      linkUrl: "https://www.youtube.com/watch?v=LDWXx0nfitU",
      linkTitle: "Health and Spirituality",
    },
  });
  // The player loads from YouTube only after the tap; answer it locally so
  // the test doesn't depend on the network.
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>player</p>" }),
  );

  await page.goto(`/doctor-talk/${thread.id}`);
  const card = page.getByRole("article", { name: title });
  await expect(card.locator("iframe")).toHaveCount(0);
  await expect(card.getByText("Health and Spirituality")).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  await card.getByRole("button", { name: /^Play video: / }).click();
  const frame = card.locator("iframe");
  await expect(frame).toHaveAttribute(
    "src",
    /^https:\/\/www\.youtube-nocookie\.com\/embed\/LDWXx0nfitU\?autoplay=1/,
  );
  // The page stays on the talk: no redirect to YouTube.
  await expect(page).toHaveURL(new RegExp(`/doctor-talk/${thread.id}$`));
  await expect(card.getByRole("link", { name: new RegExp(copy.video.openOriginal) })).toHaveAttribute(
    "href",
    "https://www.youtube.com/watch?v=LDWXx0nfitU",
  );
});

test("View more opens the whole talk in the feed, and a text post asks only for the basics", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const db = e2eDb();
  const doctor = await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
  });
  const title = `E2E long talk ${Date.now()}`;
  const ending = "The last line of a long talk.";
  await db.thread.create({
    data: {
      authorId: doctor.id,
      title,
      body: `${"A long note from practice about digestion and diet. ".repeat(12)}\n\n${ending}`,
    },
  });
  await page.goto("/doctor-talk");
  const card = page.getByRole("article", { name: title });
  const more = card.getByRole("button", { name: new RegExp(`^${copy.viewMore}`) });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(card.getByRole("button", { name: new RegExp(`^${copy.viewLess}`) })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(card.getByText(ending)).toBeVisible();
  await expect(page).toHaveURL(/\/doctor-talk$/);

  // A text post: heading, details and topic, nothing else.
  const dialog = await openComposer(page, "text");
  await expect(dialog.getByLabel(copy.modal.heading)).toBeVisible();
  await expect(dialog.getByLabel(copy.v3.topic)).toBeVisible();
  await expect(dialog.getByLabel(copy.modal.chooseImage)).toHaveCount(0);
  await expect(dialog.getByLabel(copy.modal.videoLink)).toHaveCount(0);
  await expect(dialog.getByRole("group", { name: copy.modal.pollOptions })).toHaveCount(0);
  await expect(dialog.getByText(copy.modal.privacy)).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  await dialog.getByRole("button", { name: copy.modal.close }).click();
  await expect(dialog).toHaveCount(0);
});
