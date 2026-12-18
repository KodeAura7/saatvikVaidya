import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { admin } from "../../src/content/admin";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { horizontalOverflow } from "./helpers";

// Admin lists show page numbers, so any page can be opened directly.

test("the catalogue list shows page numbers that jump to a page and keep the filters", async ({ page, baseURL }) => {
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  for (let n = 1; n <= 31; n += 1) {
    await db.product.create({
      data: {
        slug: `${E2E_CONTENT_PREFIX}paged-${n}-${token}`,
        name: `E2E Paged ${String(n).padStart(2, "0")} ${token}`,
        formId: form.id,
        description: "Made by the pagination e2e test.",
        packSize: "60 g",
        mrpPaise: 20_000,
        professionalPricePaise: 15_000,
        gstRate: 5,
        hsnCode: "30049011",
        stockItem: stockCreate("E2E Paged", 1),
      },
    });
  }
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto(`/admin/catalogue?q=${encodeURIComponent(token)}&perPage=15`);
  const nav = page.getByRole("navigation", { name: admin.common.pages });
  await expect(nav.getByRole("link", { name: admin.common.goToPage(1) })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: admin.common.goToPage(3) }).click();
  await expect(page).toHaveURL(/page=3/);
  await expect(page).toHaveURL(new RegExp(`q=${token}`));
  await expect(nav.getByRole("link", { name: admin.common.goToPage(3) })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: `E2E Paged 31 ${token}`, exact: true })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
});
