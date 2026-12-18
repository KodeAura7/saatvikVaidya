import { test, expect } from "@playwright/test";
import { signInAs } from "./auth-helpers";

// An admin list keeps its filters while the admin opens, saves or deletes
// records, and drops them when they clear them, click the menu item again or reload.

test("admin list filters survive opening, saving and deleting records", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue?q=zzremember&stock=all");
  await expect(page).toHaveURL(/q=zzremember/);

  // Back on the list from a save or a delete (no filters in the address): the filters come back, and the message stays.
  await page.goto("/admin/catalogue?notice=saved");
  await expect(page).toHaveURL(/q=zzremember/);
  await expect(page).toHaveURL(/notice=saved/);

  // A record's page keeps nothing, and the list still has its filters afterwards.
  await page.goto("/admin/catalogue/new");
  await page.goto("/admin/catalogue");
  await expect(page).toHaveURL(/q=zzremember/);

  // Clearing the filters on the page forgets them.
  await page.getByRole("searchbox").fill("");
  await expect(page).not.toHaveURL(/q=/);
  await page.goto("/admin/catalogue");
  await expect(page).not.toHaveURL(/q=/);

  // The list's own menu item starts clean too.
  await page.goto("/admin/catalogue?q=zzagain");
  await page.goto("/admin/catalogue?notice=saved");
  await expect(page).toHaveURL(/q=zzagain/);
  await page.locator('[data-admin-nav] a[href="/admin/catalogue"]').first().evaluate((link) => (link as HTMLElement).click());
  await expect(page).not.toHaveURL(/q=/);

  // A reload starts clean.
  await page.goto("/admin/catalogue?q=zzreload");
  await page.goto("/admin/catalogue");
  await expect(page).toHaveURL(/q=zzreload/);
  await page.evaluate(() => window.sessionStorage.removeItem("admin.listFilters"));
  await page.goto("/admin/catalogue?q=zzreload");
  await page.reload();
  await page.goto("/admin/catalogue");
  await expect(page).not.toHaveURL(/q=/);
});
