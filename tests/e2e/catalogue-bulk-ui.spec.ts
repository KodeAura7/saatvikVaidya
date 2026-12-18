import { test, expect } from "@playwright/test";
import { adminBulk } from "../../src/content/admin-bulk";
import { signInAs } from "./auth-helpers";
import { horizontalOverflow, openActionMenu } from "./helpers";

// Build Your Brand catalogue: Import / Export menus and the "Wrap text" switch.

test("Import and Export are single menu buttons that list every import and export", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue/build-your-brand");
  const m = adminBulk.menus;

  const imports = await openActionMenu(page, "Import");
  for (const label of [m.importProducts, m.importImages, m.importVariantPhotos, m.importBrandTerms]) {
    await expect(imports.getByRole("menuitem", { name: label })).toBeVisible();
  }
  expect(await horizontalOverflow(page)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(imports).toHaveCount(0);

  const exports = await openActionMenu(page, "Export");
  for (const label of [m.exportProducts, m.exportPhotos, m.exportVariantPhotos]) {
    await expect(exports.getByRole("menuitem", { name: label })).toBeVisible();
  }
  // Another click outside closes it.
  await page.getByRole("heading", { level: 1 }).click();
  await expect(exports).toHaveCount(0);

  // The old row of eight buttons is gone.
  await expect(page.getByRole("link", { name: m.importProducts })).toHaveCount(0);
});

test("the Wrap text switch is on by default and is remembered", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue/build-your-brand");
  const toggle = page.getByRole("switch", { name: adminBulk.wrap.label });
  await expect(toggle).toBeChecked();
  await toggle.uncheck({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-table-wrap", "off");
  await page.reload();
  await expect(page.getByRole("switch", { name: adminBulk.wrap.label })).not.toBeChecked();
  await page.getByRole("switch", { name: adminBulk.wrap.label }).check({ force: true });
  await expect(page.locator("html")).not.toHaveAttribute("data-table-wrap", "off");
});
