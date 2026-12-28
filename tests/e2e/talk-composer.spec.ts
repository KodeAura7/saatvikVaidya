import { test, expect, type Page } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";
import { openComposer, postDialog } from "./talk-helpers";

// Dr. Talk composer (spec B5, B2): heading and prompt, tools by capability,
// a required topic with a suggestion the author confirms, up to three tags
// (never chosen for the author), the preview step, the reminder, the result,
// and tapping a tag to filter the feed. Phone and desktop.

test("a doctor writes, picks a topic and three tags, previews and posts", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name: "Dr E2E Composer",
  });
  const title = `E2E composer ${Date.now()}-${test.info().project.name}`;

  await page.goto("/doctor-talk");
  await expect(page.getByText(copy.composer.label)).toBeVisible();
  const dialog = await openComposer(page);
  await expect(dialog.getByRole("heading", { name: copy.modal.title })).toBeVisible();

  await dialog.locator('input[name="title"]').fill(title);
  await dialog
    .getByLabel(copy.composer.prompt)
    .fill("A Shirodhara session for sleep: what oil and duration do you use in practice?");
  // No topic is chosen for the author: previewing without one asks for it.
  await expect(dialog.getByLabel(copy.v3.topic)).toHaveValue("");
  await dialog.getByRole("button", { name: copy.modal.preview, exact: true }).click();
  await expect(dialog.getByText(copy.errors.topicRequired)).toBeVisible();

  // The suggested topic is offered, and only used when the author confirms it.
  const suggestion = dialog.getByRole("button", { name: copy.modal.topicUse("Panchakarma & Therapies") });
  await expect(suggestion).toBeVisible();
  await expect(dialog.getByLabel(copy.v3.topic)).toHaveValue("");
  await suggestion.click();
  await expect(dialog.getByLabel(copy.v3.topic).locator("option:checked")).toHaveText("Panchakarma & Therapies");

  // Tags: suggestions are never selected; the counter starts at 0/3.
  const tagBox = dialog.getByRole("group", { name: copy.tags.label });
  await expect(tagBox).toContainText(copy.tags.counter(0, 3));
  const suggestedTag = dialog.getByRole("button", { name: copy.tags.add("Shirodhara") });
  await expect(suggestedTag).toBeVisible();
  await expect(dialog.getByRole("list", { name: copy.tags.selected })).toHaveCount(0);
  await suggestedTag.click();
  await expect(tagBox).toContainText(copy.tags.counter(1, 3));

  const search = dialog.getByRole("searchbox", { name: copy.tags.search });
  // An alias leads to the one tag.
  await search.fill("harad");
  await dialog.getByRole("button", { name: copy.tags.add("Haritaki"), exact: true }).click();
  await search.fill("qqzzmatchless");
  await expect(dialog.getByText(copy.tags.noMatch)).toBeVisible();
  await search.fill("sleep");
  await dialog.getByRole("button", { name: copy.tags.add("Sleep"), exact: true }).click();
  await expect(tagBox).toContainText(copy.tags.counter(3, 3));
  await expect(dialog.getByText(copy.tags.full)).toBeVisible();
  await expect(search).toHaveCount(0);
  // Remove one, add another.
  await dialog.getByRole("button", { name: copy.tags.remove("Haritaki") }).click();
  await expect(tagBox).toContainText(copy.tags.counter(2, 3));
  await dialog.getByRole("searchbox", { name: copy.tags.search }).fill("liver");
  await dialog.getByRole("button", { name: copy.tags.add("Liver"), exact: true }).click();
  await expect(tagBox).toContainText(copy.tags.counter(3, 3));

  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // Preview: the post as it will look, who can read it, and the reminder with its link.
  await dialog.getByRole("button", { name: copy.modal.preview, exact: true }).click();
  await expect(dialog.getByRole("heading", { name: copy.modal.previewTitle })).toBeVisible();
  await expect(dialog.getByRole("article", { name: title })).toContainText("Panchakarma & Therapies");
  await expect(dialog.getByText(copy.modal.audience)).toBeVisible();
  await expect(dialog.getByText(copy.community.reminder)).toBeVisible();
  await expect(dialog.getByRole("link", { name: new RegExp(copy.community.link) })).toHaveAttribute(
    "href",
    copy.community.href,
  );
  expect(await axeViolations(page)).toEqual([]);

  // One tap on Post makes one post, then "Published".
  const post = dialog.getByRole("button", { name: copy.modal.post, exact: true });
  await post.dblclick();
  await expect(dialog.getByRole("heading", { name: copy.modal.published })).toBeVisible();
  await dialog.getByRole("button", { name: copy.modal.done, exact: true }).click();
  await expect(postDialog(page)).toHaveCount(0);
  expect(await e2eDb().thread.count({ where: { title } })).toBe(1);

  // Tags on the card; tapping one filters the feed to it.
  const card = page.getByRole("article", { name: title }).first();
  await expect(card.getByRole("list", { name: copy.tags.listLabel })).toContainText("Shirodhara");
  await card.getByRole("link", { name: copy.tags.openTag("Liver") }).click();
  await expect(page).toHaveURL(/\/doctor-talk\?tag=\d+/);
  await expect(page.getByRole("article", { name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: copy.feed.removeFilter(copy.feed.tagChip("Liver")) })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  await page.getByRole("link", { name: copy.feed.removeFilter(copy.feed.tagChip("Liver")) }).click();
  await expect(page).toHaveURL(/\/doctor-talk$/);

  // The post page shows the tags too.
  const saved = await e2eDb().thread.findFirstOrThrow({ where: { title }, select: { id: true } });
  await page.goto(`/doctor-talk/${saved.id}`);
  await expect(page.getByRole("list", { name: copy.tags.listLabel })).toContainText("Sleep");
  expect(errors.filter((e) => !/Failed to load resource/.test(String(e)))).toEqual([]);
});

test("a text-only author sees no Image, Video or Poll, and a failed post keeps the draft", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  await signInAs(page, baseURL!, {
    role: "user",
    userType: "therapist",
    verificationStatus: "approved",
    name: "E2E Therapist Composer",
  });
  await page.goto("/doctor-talk");
  await expect(page.getByRole("button", { name: copy.composer.prompt })).toBeVisible();
  await expect(page.getByRole("button", { name: copy.composer.photo })).toHaveCount(0);
  await expect(page.getByRole("button", { name: copy.composer.addLink })).toHaveCount(0);
  await expect(page.getByRole("button", { name: copy.poll.add })).toHaveCount(0);

  const dialog = await openComposer(page);
  const title = `E2E draft ${Date.now()}-${test.info().project.name}`;
  await dialog.locator('input[name="title"]').fill(title);
  await dialog.getByLabel(copy.composer.prompt).fill("A question that must survive a failed post.");
  await dialog.getByLabel(copy.v3.topic).selectOption({ label: "Ask a Question" });
  await dialog.getByRole("button", { name: copy.modal.preview, exact: true }).click();

  // The server is unreachable once: the draft stays and the button says "Try again".
  let fail = true;
  await page.route("**/api/threads", async (route) => {
    if (fail) {
      fail = false;
      await route.abort();
    } else await route.continue();
  });
  await dialog.getByRole("button", { name: copy.modal.post, exact: true }).click();
  await expect(dialog.getByText(copy.errors.network)).toBeVisible();
  await expect(dialog.getByRole("article", { name: title })).toBeVisible();
  await dialog.getByRole("button", { name: copy.modal.tryAgain, exact: true }).click();
  await expect(dialog.getByRole("heading", { name: copy.modal.published })).toBeVisible();
  expect(await e2eDb().thread.count({ where: { title } })).toBe(1);
});

test("the Community Guidelines page opens for everyone", async ({ page }) => {
  await useFreshIp(page);
  await page.goto(copy.community.href);
  await expect(page.getByRole("heading", { level: 1, name: "Community Guidelines" })).toBeVisible();
  await expect(page.getByText(copy.community.reminder)).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
});

/** Searches the tag table by the form and waits for the filtered page. */
async function searchTags(page: Page, text: string) {
  await page.goto("/admin/content/tags");
  await page.getByLabel(copy.tags.admin.searchLabel).fill(text);
  await page.getByRole("button", { name: copy.tags.admin.searchButton, exact: true }).click();
  await page.waitForURL(/q=/);
}

test("an admin adds, renames, merges and turns off tags, and sees unmatched searches", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const token = `${Date.now()}-${test.info().project.name}`;
  const keep = `${E2E_CONTENT_PREFIX}keep ${token}`;
  const drop = `${E2E_CONTENT_PREFIX}drop ${token}`;
  const renamed = `${E2E_CONTENT_PREFIX}renamed ${token}`;
  const admin = copy.tags.admin;
  const miss = `qqzzmiss${Date.now()}${test.info().project.name}`;
  await e2eDb().tagMiss.create({ data: { term: miss, count: 3 } });
  await signInAs(page, baseURL!, { role: "admin" });
  await page.goto("/admin/content/tags");
  await expect(page.getByRole("heading", { level: 1, name: admin.title })).toBeVisible();
  // Group headings are for administrators only: they show here.
  await expect(page.getByText("Diseases & Conditions").first()).toBeVisible();
  await expect(page.getByText(miss, { exact: true })).toBeVisible();
  await expect(page.getByText(admin.missCount(3)).first()).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  for (const name of [keep, drop]) {
    await page.getByLabel(admin.nameLabel, { exact: true }).fill(name);
    await page.getByRole("button", { name: admin.addButton }).click();
    await expect(page.getByText(admin.notices.added, { exact: true })).toBeVisible();
  }
  await searchTags(page, token);
  await expect(page.getByRole("button", { name: `${admin.rename}: ${drop}` })).toBeVisible();

  await page.getByLabel(admin.renameLabel(drop)).fill(renamed);
  await page.getByRole("button", { name: `${admin.rename}: ${drop}` }).click();
  await expect(page.getByText(admin.notices.renamed, { exact: true })).toBeVisible();
  await searchTags(page, token);
  await page.getByLabel(admin.mergeLabel(renamed)).fill(keep);
  await page.getByRole("button", { name: `${admin.mergeButton}: ${renamed}` }).click();
  await expect(page.getByText(admin.notices.merged, { exact: true })).toBeVisible();
  const merged = await e2eDb().tag.findFirstOrThrow({ where: { name: { startsWith: renamed } } });
  expect(merged.active).toBe(false);
  expect(merged.mergedIntoId).not.toBeNull();

  await searchTags(page, token);
  await page.getByRole("button", { name: `${admin.deactivate}: ${keep}` }).click();
  await expect(page.getByText(admin.notices.deactivated, { exact: true })).toBeVisible();
  expect((await e2eDb().tag.findFirstOrThrow({ where: { name: keep } })).active).toBe(false);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors.filter((e) => !/Failed to load resource/.test(String(e)))).toEqual([]);
});
