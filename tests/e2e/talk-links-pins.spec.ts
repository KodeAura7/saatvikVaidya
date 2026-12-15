import { test, expect } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Dr. Talk: a talk can carry a link instead of images, an admin pins a talk
// to the top of Dr. Talk for everyone, and an author pins their own talks to
// the top of their profile.

test("a doctor posts a talk with a link and no images", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name: "Dr E2E Linker",
  });
  const title = `E2E link talk ${Date.now()}`;
  await page.goto("/doctor-talk");
  await page.getByRole("button", { name: copy.composer.addLink }).click();
  await page.getByLabel(copy.form.category, { exact: true }).selectOption({ label: "Kidney care" });
  await page.getByLabel(copy.form.title).fill(title);
  await page.getByLabel(copy.form.body).fill("My new video on kidney care.");
  await page.getByLabel(copy.form.link).fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  // While a link is added, images are off.
  await expect(page.getByRole("button", { name: copy.composer.photo })).toBeDisabled();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole("button", { name: copy.form.submit }).click();

  await expect(page).toHaveURL(/\/doctor-talk\/\d+$/);
  // A YouTube link plays inside the talk; the original stays one tap away.
  await expect(page.getByRole("button", { name: /^Play video: / })).toBeVisible();
  const original = page.getByRole("link", { name: new RegExp(copy.video.openOriginal) });
  await expect(original).toHaveAttribute("href", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await expect(original).toHaveAttribute("target", "_blank");
  expect(errors.filter((e) => !/ytimg|Failed to load resource/.test(String(e)))).toEqual([]);
});

test("a bad link is refused", async ({ page, baseURL }) => {
  await useFreshIp(page);
  await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
  await page.goto("/doctor-talk");
  await page.getByRole("button", { name: copy.composer.addLink }).click();
  await page.getByLabel(copy.form.category, { exact: true }).selectOption({ label: "Kidney care" });
  await page.getByLabel(copy.form.title).fill("E2E bad link");
  await page.getByLabel(copy.form.body).fill("Talk with a broken link.");
  await page.getByLabel(copy.form.link).fill("javascript:alert(1)");
  await page.getByRole("button", { name: copy.form.submit }).click();
  await expect(page.getByText(copy.errors.link)).toBeVisible();
});

test("an admin pins a talk to the top of Dr. Talk for everyone", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const author = await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
  const db = e2eDb();
  const old = await db.thread.create({
    data: { authorId: author.id, title: "E2E old pinned candidate", body: "An older talk to pin.", createdAt: new Date(Date.now() - 86_400_000) },
  });
  await db.thread.create({ data: { authorId: author.id, title: "E2E newer talk", body: "A newer talk, not pinned." } });

  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "admin" });
  await page.goto("/doctor-talk");
  await page
    .getByRole("article", { name: "E2E old pinned candidate" })
    .getByRole("button", { name: copy.pin.adminPin })
    .click();
  await expect.poll(async () => (await db.thread.findUniqueOrThrow({ where: { id: old.id } })).pinnedAt !== null).toBe(true);

  // A customer sees it first, marked as pinned.
  await page.context().clearCookies();
  await signInAs(page, baseURL!, { role: "user" });
  await page.goto("/doctor-talk");
  const first = page.getByRole("article").first();
  await expect(first).toContainText("E2E old pinned candidate");
  await expect(first).toContainText(copy.pin.pinned);
  await expect(first.getByRole("button", { name: copy.pin.adminUnpin })).toHaveCount(0);
});

test("an author pins their own talk on their profile", async ({ page, baseURL }) => {
  await useFreshIp(page);
  const author = await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
  const db = e2eDb();
  const old = await db.thread.create({
    data: { authorId: author.id, title: "E2E profile pin me", body: "An older talk.", createdAt: new Date(Date.now() - 86_400_000) },
  });
  await db.thread.create({ data: { authorId: author.id, title: "E2E profile newer", body: "A newer talk." } });

  await page.goto(`/doctor-talk/people/${author.id}`);
  const card = page.getByRole("article", { name: "E2E profile pin me" });
  await card.getByRole("button", { name: copy.pin.profilePin }).click();
  await expect.poll(async () => (await db.thread.findUniqueOrThrow({ where: { id: old.id } })).profilePinnedAt !== null).toBe(true);
  await page.goto(`/doctor-talk/people/${author.id}`);
  const first = page.getByRole("article").first();
  await expect(first).toContainText("E2E profile pin me");
  await expect(first).toContainText(copy.pin.pinnedOnProfile);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
});
