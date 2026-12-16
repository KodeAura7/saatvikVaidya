import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { admin } from "../../src/content/admin";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";

// Admin list search: typing filters the list after a short pause, no button.

test("typing in the catalogue search filters the list without pressing a button", async ({ page, baseURL }) => {
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const name = `E2E Typed ${token}`;
  await db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}typed-${token}`,
      name,
      formId: form.id,
      description: "A product made by the search e2e test.",
      packSize: "60 g",
      mrpPaise: 20_000,
      professionalPricePaise: 15_000,
      gstRate: 5,
      hsnCode: "30049011",
      stockItem: stockCreate("E2E Typed", 1),
    },
  });
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue");
  const box = page.getByRole("searchbox", { name: admin.catalogue.searchLabel });
  await box.click();
  await page.keyboard.type(`e2e typed ${token}`);
  await expect(page).toHaveURL(/[?&]q=/);
  await expect(page.getByText(admin.catalogue.count(1))).toBeVisible();
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  // The cursor stayed in the box while the list updated.
  await expect(box).toBeFocused();
});

test("catalogue filters live in a window", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue");
  // Only the search box and a Filters button are on the page.
  await expect(page.getByLabel(admin.catalogue.statusFilter)).toHaveCount(0);
  await page.getByRole("button", { name: admin.common.filters }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(admin.catalogue.statusFilter).selectOption("hidden");
  await dialog.getByLabel(admin.catalogue.perPageLabel).selectOption("50");
  await dialog.getByRole("button", { name: admin.common.filter }).click();
  await expect(page).toHaveURL(/status=hidden/);
  await expect(page).toHaveURL(/perPage=50/);
  await expect(dialog).toBeHidden();
  // The button counts the filters set.
  await expect(page.getByRole("button", { name: new RegExp(`${admin.common.filters}\\s*1`) })).toBeVisible();
});

test("the homepage category list has the same search bar", async ({ page, baseURL }) => {
  const adminSite = await import("../../src/content/admin-site");
  await signInAs(page, baseURL!, { role: "admin", adminRole: "content" });
  await page.goto("/admin/content/categories");
  const rows = page.locator("#admin-main tbody tr");
  const before = await rows.count();
  await page.getByRole("searchbox", { name: adminSite.adminHome.search.label }).fill("zzzz-no-such-category");
  await expect(page).toHaveURL(/q=zzzz/);
  await expect(page.getByText(admin.common.noResults)).toBeVisible();
  expect(before).toBeGreaterThan(0);
});
