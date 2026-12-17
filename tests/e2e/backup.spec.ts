import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { backup } from "../../src/content/backup";
import { signInAs } from "./auth-helpers";

// Admin > Backup: download a backup, load it back; only super admins get in.

test("a super admin downloads a backup and loads it back", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "super" });
  await page.goto("/admin/backup");
  await expect(page.getByRole("heading", { name: backup.title })).toBeVisible();
  // No sideways scrolling on a phone or a desktop.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: backup.exportButton }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^saatvik-backup-categories-courses-posts-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  const file = JSON.parse(await readFile(path, "utf8"));
  expect(file.app).toBe("saatvik-vaidya-backup");

  await page.locator('input[type="file"]').setInputFiles(path);
  await page.getByLabel(backup.confirm).check();
  await page.getByRole("button", { name: backup.importButton, exact: true }).click();
  await expect(page.getByText(backup.resultTitle)).toBeVisible();
  await expect(page.getByText(backup.tables.productCategories, { exact: false }).first()).toBeVisible();
});

test("a catalogue admin cannot open the backup page or download", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  expect((await page.goto("/admin/backup"))?.status()).toBe(404);
  const res = await page.request.get("/admin/backup/export?sections=posts");
  expect(res.status()).toBe(404);
});
