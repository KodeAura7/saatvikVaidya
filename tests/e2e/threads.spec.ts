import { test, expect } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { admin } from "../../src/content/admin";
import { adminHome } from "../../src/content/admin-site";
import {
  E2E_CONTENT_PREFIX,
  e2eDb,
  signInAs,
  useFreshIp,
} from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";
import { fillPost, openComposer, publish } from "./talk-helpers";

// Dr. Talk threads: a verified doctor posts, replies and likes; a customer
// reads and likes but cannot post or reply; signed-out visitors are asked to
// sign in. Any member votes in a thread's poll.

test("signed-out visitors are asked to sign in", async ({ page }) => {
  await page.goto("/doctor-talk");
  // With no threads yet the page is a sign-in card; once there are threads it
  // shows the newest one, cut short, above a sign-in gate.
  await expect(
    page
      .getByRole("heading", { name: copy.signedOutTitle })
      .or(page.getByText(copy.v3.gateTitle)),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: copy.signIn }).first(),
  ).toBeVisible();
});

test("a verified doctor posts, replies and likes", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name: "Dr E2E Thread",
  });
  const title = `E2E thread ${Date.now()}`;

  await page.goto("/doctor-talk");
  await openComposer(page);
  await fillPost(page, {
    title,
    body: "How do you manage chronic gastritis in practice?",
    topic: "Clinical Discussion",
  });
  const id = await publish(page, title);

  await page.goto(`/doctor-talk/${id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();

  await page
    .getByLabel(copy.reply.label)
    .fill("I start with Avipattikar churna.");
  await page
    .getByRole("button", { name: copy.reply.submit, exact: true })
    .click();
  await expect(
    page.getByText("I start with Avipattikar churna."),
  ).toBeVisible();

  // Reply to that reply: it shows indented under it, as on social media.
  await page
    .getByRole("button", { name: copy.reply.replyTo("Dr E2E Thread") })
    .click();
  const answer = page.getByLabel(copy.reply.replyToLabel("Dr E2E Thread"));
  await expect(answer).toBeFocused();
  await answer.fill("And how long do you continue it?");
  await answer
    .locator("xpath=ancestor::form")
    .getByRole("button", { name: copy.reply.submit, exact: true })
    .click();
  const nested = page.getByRole("list", {
    name: copy.reply.nestedLabel("Dr E2E Thread"),
  });
  await expect(
    nested.getByText("And how long do you continue it?"),
  ).toBeVisible();
  await expect(answer).toHaveCount(0);

  // Answering the nested reply starts with "@name" and stays in the same group.
  await nested
    .getByRole("button", { name: copy.reply.replyTo("Dr E2E Thread") })
    .click();
  await expect(answer).toHaveValue(copy.reply.mention("Dr E2E Thread"));
  await answer.press("End");
  await answer.pressSequentially("Two weeks.");
  await answer
    .locator("xpath=ancestor::form")
    .getByRole("button", { name: copy.reply.submit, exact: true })
    .click();
  await expect(nested.getByText("@Dr E2E Thread Two weeks.")).toBeVisible();
  await expect(nested.getByRole("listitem")).toHaveCount(2);
  expect(await horizontalOverflow(page)).toBe(0);

  await page.getByRole("button", { name: new RegExp(copy.likeAction) }).click();
  await expect(
    page.getByRole("button", { name: new RegExp(copy.unlikeAction) }),
  ).toBeVisible();

  await page.goto("/doctor-talk");
  await expect(page.getByRole("article", { name: title })).toBeVisible();
  await expect(page.getByText(copy.reply.count(3)).first()).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // In the feed, the replies count opens a sheet over the page (no
  // navigation) with the replies, the replies to them, and a reply box.
  await page
    .getByRole("article", { name: title })
    .getByRole("link", { name: copy.reply.count(3) })
    .click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toHaveAccessibleName(
    `${copy.reply.listLabel} · ${copy.reply.count(3)}`,
  );
  await expect(page).toHaveURL(/\/doctor-talk$/);
  const sheetNested = sheet.getByRole("list", {
    name: copy.reply.nestedLabel("Dr E2E Thread"),
  });
  await expect(sheetNested.getByRole("listitem")).toHaveCount(2);
  expect(await axeViolations(page)).toEqual([]);

  await sheet.getByLabel(copy.reply.label).fill("Diet matters as much.");
  await sheet
    .getByRole("button", { name: copy.reply.submit, exact: true })
    .last()
    .click();
  await expect(sheet.getByText("Diet matters as much.")).toBeVisible();
  await expect(sheet).toHaveAccessibleName(
    `${copy.reply.listLabel} · ${copy.reply.count(4)}`,
  );

  // Reply to a reply from inside the sheet.
  await sheet
    .getByRole("button", { name: copy.reply.replyTo("Dr E2E Thread") })
    .last()
    .click();
  const sheetAnswer = sheet.getByLabel(
    copy.reply.replyToLabel("Dr E2E Thread"),
  );
  await expect(sheetAnswer).toBeFocused();
  await sheetAnswer.fill("Agreed.");
  await sheetAnswer
    .locator("xpath=ancestor::form")
    .getByRole("button", { name: copy.reply.submit, exact: true })
    .click();
  await expect(sheet.getByText("Agreed.")).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText(copy.reply.count(5)).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("a customer can read, like and reply, but has no composer", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const author = await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
  });
  const thread = await e2eDb().thread.create({
    data: {
      authorId: author.id,
      title: "E2E readable thread",
      body: "A question for the doctors.",
    },
  });
  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "user" });

  await page.goto(`/doctor-talk/${thread.id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "E2E readable thread" }),
  ).toBeVisible();
  // Every signed-in member may comment.
  await expect(page.getByLabel(copy.reply.label)).toBeVisible();
  await page.getByRole("button", { name: new RegExp(copy.likeAction) }).click();
  await expect(
    page.getByRole("button", { name: new RegExp(copy.unlikeAction) }),
  ).toBeVisible();
  // UI v3: the count is in the like button's accessible name.
  await expect(page.getByRole("button", { name: new RegExp(copy.like(1)) })).toBeVisible();
  await page.goto("/doctor-talk");
  // No composer (not even a disabled one); a way to complete the profile instead.
  await expect(
    page.getByRole("link", { name: copy.completeProfile.cta }),
  ).toHaveAttribute("href", copy.completeProfile.href);
  await expect(
    page.getByRole("button", { name: copy.composer.prompt }),
  ).toHaveCount(0);
});

test("a doctor adds a poll and a customer votes", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name: "Dr E2E Poll",
  });
  const title = `E2E poll ${Date.now()}`;

  await page.goto("/doctor-talk");
  // The Poll button opens the composer with four option boxes.
  const dialog = await openComposer(page, "poll");
  await fillPost(page, {
    title,
    body: "Which first-line remedy do you prefer for acidity?",
    topic: "Clinical Discussion",
  });
  await expect(dialog.getByLabel(copy.modal.option(4))).toBeVisible();
  await dialog.getByLabel(copy.modal.option(1)).fill("Avipattikar churna");
  await dialog.getByLabel(copy.modal.option(2)).fill("Kamdudha ras");
  await dialog.getByLabel(copy.modal.option(3)).fill("Shatavari");
  // Only poll fields: no image or link boxes.
  await expect(dialog.getByLabel(copy.modal.chooseImage)).toHaveCount(0);
  await expect(dialog.getByLabel(copy.modal.videoLink)).toHaveCount(0);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  const id = await publish(page, title);

  const url = `/doctor-talk/${id}`;
  await page.goto(url);
  const poll = page.getByRole("region", { name: copy.poll.label });
  // The author sees the results straight away.
  await expect(
    poll.getByRole("button", { name: /^Shatavari, 0%/ }),
  ).toBeVisible();

  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "user" });
  await page.goto(url);
  await expect(poll.getByText(copy.poll.pick, { exact: false })).toBeVisible();
  await expect(
    poll.getByRole("button", { name: "Kamdudha ras", exact: true }),
  ).toBeVisible();
  await poll.getByRole("button", { name: "Kamdudha ras", exact: true }).click();
  await expect(
    poll.getByRole("button", { name: /^Kamdudha ras, 100%.*your vote$/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    poll.getByText(copy.poll.votes(1), { exact: false }),
  ).toBeVisible();

  await page.goto("/doctor-talk");
  const card = page.getByRole("article", { name: title });
  await expect(
    card.getByRole("button", { name: /^Kamdudha ras, 100%/ }),
  ).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

// A valid 1×1 PNG, so the browser can draw it.
const pixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test("a doctor posts a thread with an image and a link", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const imageAuthor = await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name: "Dr E2E Image",
  });
  const title = `E2E image ${Date.now()}`;

  await page.goto("/doctor-talk");
  // The Photo button opens the composer with "Choose an image".
  const dialog = await openComposer(page, "photo");
  await fillPost(page, {
    title,
    body: "Tongue picture attached. Guide: https://example.com/tongue-guide.",
    topic: "Clinical Discussion",
  });
  await expect(dialog.getByLabel(copy.modal.videoLink)).toHaveCount(0);
  await dialog.getByLabel(copy.modal.chooseImage).setInputFiles({
    name: "tongue.png",
    mimeType: "image/png",
    buffer: pixelPng,
  });
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  const id = await publish(page, title);

  await page.goto(`/doctor-talk/${id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  const link = page.getByRole("link", {
    name: /^https:\/\/example\.com\/tongue-guide/,
  });
  await expect(link).toHaveAttribute(
    "href",
    "https://example.com/tongue-guide",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  const image = page.getByRole("img", {
    name: copy.imageAlt(1, 1, "Dr E2E Image"),
  });
  await expect(image).toBeVisible();
  expect(
    await image.evaluate((element: HTMLImageElement) => element.naturalWidth),
  ).toBe(1);
  const src = await image.getAttribute("src");
  expect(src).toMatch(/^\/api\/thread-images\/\d+$/);

  const threadId = page.url().match(/\/doctor-talk\/(\d+)/)![1];

  // On the thread page an image opens the full-screen viewer, not a new tab.
  await image.click();
  const viewer = page.getByRole("dialog", {
    name: copy.viewer.title("Dr E2E Image"),
  });
  await expect(viewer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);

  await page.goto("/doctor-talk");
  const feedImage = page
    .getByRole("article", { name: title })
    .getByRole("img", { name: copy.imageAlt(1, 1, "Dr E2E Image") });
  await expect(feedImage).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // In the feed, a tap on the image previews it straight away, over the feed.
  await feedImage.click();
  await expect(viewer).toBeVisible();
  await expect(
    viewer.getByRole("img", { name: copy.imageAlt(1, 1, "Dr E2E Image") }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/doctor-talk$/);
  expect(await axeViolations(page)).toEqual([]);
  await viewer.getByRole("button", { name: "Close" }).click();
  await expect(viewer).toHaveCount(0);
  expect(errors).toEqual([]);

  // Signed out, visitors see only the newest three posts: three newer ones
  // push this post (and its image) out of the preview, so neither is open.
  for (let i = 0; i < 3; i++) {
    await e2eDb().thread.create({
      data: { authorId: imageAuthor.id, title: `E2E newer ${Date.now()} ${i}`, body: "A newer talk to push this one down." },
    });
  }
  await page.context().clearCookies();
  expect((await page.request.get(src!)).status()).toBe(404);
  expect(
    (await page.request.get(`/api/threads/${threadId}/replies`)).status(),
  ).toBe(401);
  expect(
    (
      await page.request.post("/api/threads", {
        multipart: { title, body: "x".repeat(20) },
      })
    ).status(),
  ).toBeGreaterThanOrEqual(400);
});

test("admins manage Dr. Talk categories; doctors file and filter threads by them", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const token = Date.now().toString(36);
  const name = `E2E Liver care ${token}`;

  // The admin adds a category under Content.
  await signInAs(page, baseURL!, { role: "admin" });
  await page.goto("/admin/content/thread-categories");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Dr. Talk categories",
  );
  await expect(page.getByText("Clinical Discussion")).toBeVisible();
  await page
    .getByRole("link", { name: adminHome.add("Dr. Talk category") })
    .click();
  await page
    .getByLabel(admin.common.key, { exact: true })
    .fill(`${E2E_CONTENT_PREFIX}liver-${token}`);
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Sort order").fill("1");
  await page.getByLabel("Show on the site").check();
  await page.getByRole("button", { name: admin.common.create }).click();
  await expect(page.getByText(admin.common.notices.created)).toBeVisible();
  await expect(page.getByText(name)).toBeVisible();

  // A doctor picks it when starting a thread, and it is a filter.
  await page.context().clearCookies();
  await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
  });
  const title = `E2E category thread ${token}`;
  await page.goto("/doctor-talk");
  // UI v3 (v10): categories are the "All topics" drop-down in the filter panel.
  const openFilters = async () => {
    const toggle = page.getByText(/^Filters( \(\d+\))?$/);
    if (!(await page.getByRole("form", { name: copy.feed.filtersPanel }).isVisible())) await toggle.click();
    return page.getByRole("form", { name: copy.feed.filtersPanel }).getByLabel(copy.feed.groups.topic);
  };
  let topics = await openFilters();
  await expect(topics.getByRole("option", { name })).toHaveCount(1);
  const dialog = await openComposer(page);
  const select = dialog.getByLabel(copy.v3.topic);
  await expect(
    select.getByRole("option", { name: "Case Study" }),
  ).toHaveCount(1);
  // The earlier topics are gone: only the 12 of the spec (plus any the admin adds).
  await expect(select.getByRole("option", { name: "Women's health" })).toHaveCount(0);
  await fillPost(page, {
    title,
    body: "Which formulations do you trust for fatty liver?",
    topic: name,
  });
  await publish(page, title);
  await expect(page.getByRole("article", { name: title }).getByText(name)).toBeVisible();

  await page.goto("/doctor-talk");
  await page.goto("/doctor-talk");
  topics = await openFilters();
  await topics.selectOption({ label: name });
  await page.getByRole("button", { name: copy.feed.apply }).click();
  await expect(page).toHaveURL(/category=/);
  await expect(page.getByRole("article", { name: title })).toBeVisible();
  topics = await openFilters();
  await expect(topics.locator("option:checked")).toHaveText(name);
  await topics.selectOption({ label: "Clinical Discussion" });
  await page.getByRole("button", { name: copy.feed.apply }).click();
  await expect(page.getByRole("article", { name: title })).toHaveCount(0);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // Hidden by the admin: no longer offered or a filter; the thread stays.
  await e2eDb().threadCategory.updateMany({
    where: { key: `${E2E_CONTENT_PREFIX}liver-${token}` },
    data: { active: false },
  });
  await page.goto("/doctor-talk");
  topics = await openFilters();
  await expect(topics.getByRole("option", { name })).toHaveCount(0);
  await expect(page.getByRole("article", { name: title })).toBeVisible();
  expect(errors).toEqual([]);
});
