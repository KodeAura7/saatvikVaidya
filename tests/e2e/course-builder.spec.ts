import { randomInt } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { courseBuilder } from "../../src/content/course-builder";
import { e2eDb, signInAs } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// The admin course builder: key from the title, the Basic tab, extra tabs
// with rich text and files, the badge and state on the public page, the
// Active switch in the list and the details page. Courses made here start
// "E2E " (so their key starts "e2e-") and are removed at the end.

const token = () => `${Date.now().toString(36)}${randomInt(1000)}`;
const main = (page: Page) => page.locator("#admin-main");
const b = courseBuilder.basic;

// A tiny but real PDF (starts with %PDF-).
const pdf = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

test("build a course with tabs, files, a badge and a state, then see it live", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const title = `E2E Builder ${token()}`;
  await signInAs(page, baseURL!, { role: "admin" });
  try {
    await page.goto("/admin/content/courses/new");
    const form = main(page);

    // The key follows the title.
    await form.getByLabel("Title", { exact: true }).fill(title);
    await expect(form.getByLabel(b.key)).toHaveValue(/^e2e-builder-/);

    await form.getByLabel(b.body).fill("A short description.");
    await form.getByLabel(b.state).selectOption("COMING_SOON");
    await form.getByLabel(b.badge, { exact: true }).selectOption("NEW");
    await form.getByLabel(b.contact).fill("+91 98765 43210");
    // Active so the public page can be opened.
    await form.getByLabel("Show on the site").check();

    // A tab: pick the heading, write, add a document and a button for it.
    await form.getByRole("button", { name: courseBuilder.tabs.addTab }).click();
    await form.getByLabel(courseBuilder.section.heading).selectOption("documents");
    await expect(form.getByRole("tab", { name: courseBuilder.section.kinds.documents })).toBeVisible();
    const editor = form.getByRole("textbox", { name: courseBuilder.section.text });
    await editor.click();
    await page.keyboard.type("Read this first");
    await form.getByLabel(courseBuilder.section.addDocument, { exact: false }).first().setInputFiles({
      name: "outline.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await expect(form.getByLabel(courseBuilder.section.itemLabel)).toHaveValue("outline.pdf");
    await form.getByRole("button", { name: courseBuilder.section.addButton }).click();
    await form.getByLabel(courseBuilder.section.buttonLabel).fill("Download outline");

    // "Other" shows a name field, and the tab takes that name.
    await form.getByRole("button", { name: courseBuilder.tabs.addTab }).click();
    await form.getByLabel(courseBuilder.section.heading).last().selectOption("other");
    await form.getByLabel(courseBuilder.section.customName).fill("Fees");
    await expect(form.getByRole("tab", { name: "Fees" })).toBeVisible();

    await form.getByRole("button", { name: "Add course" }).click();
    const row = main(page).getByRole("row").filter({ hasText: title });
    await expect(row).toContainText(b.stateLabels.COMING_SOON);
    await expect(row).toContainText("NEW");

    // The Active switch is the first column and saves on its own.
    const toggle = row.getByRole("switch");
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    // It is disabled while saving; wait for that to finish before reloading.
    await expect(toggle).toBeEnabled();
    await page.reload();
    await expect(main(page).getByRole("row").filter({ hasText: title }).getByRole("switch")).not.toBeChecked();
    const again = main(page).getByRole("row").filter({ hasText: title }).getByRole("switch");
    await again.click();
    await expect(again).toBeChecked();
    await expect(again).toBeEnabled();

    // The public page shows the tab, its button and the coming-soon note.
    const db = e2eDb();
    const saved = await db.courseTeaser.findFirstOrThrow({ where: { title } });
    expect(saved.key).toMatch(/^e2e-builder-/);
    await page.goto(`/courses/${saved.key}`);
    await expect(page.getByRole("heading", { name: courseBuilder.section.kinds.documents, level: 2 })).toBeVisible();
    await expect(page.getByText("Read this first")).toBeVisible();
    const download = page.getByRole("link", { name: "Download outline" });
    const href = await download.getAttribute("href");
    expect(href).toMatch(/^\/api\/course-files\/\d+\?download=1$/);
    const file = await page.request.get(href!);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-disposition"]).toContain("attachment");
    await expect(page.getByRole("heading", { name: courseBuilder.page.comingSoon, level: 2 })).toBeVisible();
    await expect(page.getByRole("link", { name: courseBuilder.page.call("+91 98765 43210") })).toBeVisible();
    // Nothing to buy while it is coming soon.
    await expect(page.getByRole("button", { name: /enrol|add to cart/i })).toHaveCount(0);

    // Details page: counts and analytics blocks.
    await page.goto(`/admin/content/courses/${saved.id}`);
    await expect(main(page).getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(main(page).getByText(courseBuilder.details.noEnrolments)).toBeVisible();
    await expect(main(page).getByRole("heading", { name: courseBuilder.details.byType })).toBeVisible();
    expect(await horizontalOverflow(page)).toBe(0);
    expect(await axeViolations(page)).toEqual([]);

    // Edit keeps the tabs, and the key can't be changed.
    await page.goto(`/admin/content/courses/${saved.id}/edit`);
    await expect(main(page).getByRole("tab", { name: courseBuilder.section.kinds.documents })).toBeVisible();
    await expect(main(page).getByRole("tab", { name: "Fees" })).toBeVisible();
    await expect(main(page).getByLabel(b.key)).toHaveValue(saved.key);
    expect(await horizontalOverflow(page)).toBe(0);
    expect(await axeViolations(page)).toEqual([]);
  } finally {
    await e2eDb().courseTeaser.deleteMany({ where: { title } });
  }
  expect(errors).toEqual([]);
});

test("the upload route refuses files that are not what they say", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin" });
  const response = await page.request.post("/api/admin/course-files", {
    multipart: { kind: "image", file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("not an image at all") } },
    headers: { origin: baseURL! },
  });
  expect(response.status()).toBe(415);
  const anon = await page.context().browser()!.newContext();
  const denied = await anon.request.post(`${baseURL}/api/admin/course-files`, {
    multipart: { kind: "image", file: { name: "x.png", mimeType: "image/png", buffer: pdf } },
    headers: { origin: baseURL! },
  });
  expect(denied.status()).toBe(404);
  await anon.close();
});
