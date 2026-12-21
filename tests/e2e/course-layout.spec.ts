import { randomInt } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { courseBuilder } from "../../src/content/course-builder";
import { e2eDb, signInAs } from "./auth-helpers";
import { collectErrors, horizontalOverflow } from "./helpers";

// Course builder extras: order of the parts in a tab, a tab in the right-hand
// column, a separate course-page image, and Import / Export on the list.
// Courses made here start "E2E " and are removed at the end.

const token = () => `${Date.now().toString(36)}${randomInt(1000)}`;
const main = (page: Page) => page.locator("#admin-main");
const b = courseBuilder.basic;
const s = courseBuilder.section;
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("a tab can sit in the right column, reorder its parts, and the page shows its own image", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const title = `E2E Layout ${token()}`;
  const db = e2eDb();
  await signInAs(page, baseURL!, { role: "admin" });
  try {
    await page.goto("/admin/content/courses/new");
    const form = main(page);
    await form.getByLabel("Title", { exact: true }).fill(title);
    await form.getByLabel(b.body).fill("Layout test.");
    await form.getByLabel("Show on the site").check();

    // Card image, then a different image for the course page.
    await form.getByLabel(b.image).setInputFiles({ name: "card.png", mimeType: "image/png", buffer: png });
    await form.getByLabel(b.showPageImage).check();
    await expect(form.getByLabel(b.sameImage)).toBeChecked();
    await form.getByLabel(b.sameImage).uncheck();
    await form.getByLabel(b.pageImage).setInputFiles({ name: "page.png", mimeType: "image/png", buffer: png });

    await form.getByRole("button", { name: courseBuilder.tabs.addTab }).click();
    await form.getByLabel(s.sidebar).check();
    await form.getByLabel(s.blockUp(s.blocks.buttons)).click();
    await form.getByLabel(s.blockUp(s.blocks.buttons)).click();
    await form.getByLabel(s.blockUp(s.blocks.buttons)).click();
    await form.getByRole("textbox", { name: s.text }).click();
    await page.keyboard.type("Sidebar words");

    await form.getByRole("button", { name: "Add course" }).click();
    await expect(page).toHaveURL(/\/admin\/content\/courses\?notice=created/);

    const row = await db.courseTeaser.findFirstOrThrow({ where: { title }, include: { sections: true } });
    expect(row.sameImage).toBe(false);
    expect(row.showPageImage).toBe(true);
    expect(row.imageSrc).not.toBe(row.pageImageSrc);
    expect(row.pageImageSrc).toMatch(/^\/api\/course-files\/\d+$/);
    expect(row.sections[0]!.inSidebar).toBe(true);
    expect((row.sections[0]!.layout as string[])[0]).toBe("buttons");

    await page.goto(`/courses/${row.key}`);
    await expect(page.locator(".ac-page-img")).toHaveAttribute("src", row.pageImageSrc!);
    await expect(page.locator(".ac-side")).toContainText("Sidebar words");
    await expect(page.locator(".ac-main")).not.toContainText("Sidebar words");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    // Export lists the course; the file is JSON that Import accepts.
    const exported = await page.request.get("/admin/content/courses/export");
    expect(exported.ok()).toBe(true);
    const data = (await exported.json()) as { courses: { title: string }[] };
    expect(data.courses.map((course) => course.title)).toContain(title);
    await page.goto("/admin/content/courses");
    await expect(main(page).getByRole("link", { name: courseBuilder.list.import })).toBeVisible();
    await expect(main(page).getByRole("link", { name: courseBuilder.list.export })).toBeVisible();
    await page.goto("/admin/content/courses/import");
    await main(page).locator('input[type="file"]').setInputFiles({
      name: "courses.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
    await main(page).getByRole("button", { name: courseBuilder.transfer.submit }).click();
    await expect(main(page)).toContainText("skipped because the key already exists");
    expect(errors.filter((message) => !/favicon/.test(message))).toEqual([]);
  } finally {
    await db.courseTeaser.deleteMany({ where: { title } });
  }
});

test("a tab video set to autoplay is muted so the browser lets it play", async ({ page, baseURL }) => {
  const key = `e2e-auto-${token()}`;
  const db = e2eDb();
  await signInAs(page, baseURL!, { role: "admin" });
  try {
    const course = await db.courseTeaser.create({
      data: { key, tag: "x", title: `E2E Auto ${key}`, body: "x", metaLabel: "a", metaValue: "b", linkLabel: "c", active: true },
    });
    const file = await db.courseFile.create({
      data: { courseId: course.id, fileKey: `course-files/e2e/${key}.mp4`, name: "v.mp4", contentType: "video/mp4", sizeBytes: 10 },
    });
    await db.courseSection.create({
      data: {
        courseId: course.id,
        kind: "overview",
        active: true,
        media: { kind: "video", src: `/api/course-files/${file.id}`, autoplay: true },
        bodyHtml: "<p>Hi</p>",
      },
    });
    await page.goto(`/courses/${key}`);
    await expect(page.getByText("Hi", { exact: true })).toBeVisible();
    // Autoplay videos are muted (browsers only allow silent autoplay).
    expect(await page.locator(".ac-media video").evaluate((video: HTMLVideoElement) => video.muted)).toBe(true);
  } finally {
    await db.courseTeaser.deleteMany({ where: { key } });
  }
});
