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

test("catalogue filters are dropdowns with several values, shown as chips", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue");
  const c = admin.catalogue;
  // The filters sit on top of the table; pick two values in one dropdown.
  await page.getByRole("button", { name: c.statusFilter }).click();
  await page.getByRole("menuitemcheckbox", { name: c.statuses.hidden }).click();
  await expect(page).toHaveURL(/status=hidden/);
  await page.getByRole("menuitemcheckbox", { name: c.statuses.active }).click();
  await expect(page).toHaveURL(/status=active%2Chidden|status=active,hidden/);
  await page.keyboard.press("Escape");
  // Each picked value is a chip that removes itself.
  const chips = page.getByRole("group", { name: c.activeFilters });
  await expect(chips.getByRole("link")).toHaveCount(3); // two chips and "Clear all"
  await page.getByRole("link", { name: c.removeFilter(`${c.statusFilter}: ${c.statuses.hidden}`) }).click();
  await expect(page).toHaveURL(/status=active($|&)/);
  await chips.getByRole("link", { name: c.clearAllFilters }).click();
  await expect(chips).toHaveCount(0);
});

test("catalogue filters by form, practice area and price range", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue");
  const c = admin.catalogue;
  await page.getByRole("button", { name: c.formFilter }).click();
  await page.getByRole("menuitemcheckbox").first().click();
  await expect(page).toHaveURL(/form=\d+/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: c.areaFilter }).click();
  await expect(page.getByRole("menuitemcheckbox").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel(c.priceMin).fill("100");
  await page.getByLabel(c.priceMax).fill("5000");
  await expect(page).toHaveURL(/minPrice=100/);
  await expect(page).toHaveURL(/maxPrice=5000/);
  const chips = page.getByRole("group", { name: c.activeFilters });
  await expect(chips.getByRole("link", { name: c.removeFilter(`${c.priceFilter}: ${c.priceChip(100, 5000)}`) })).toBeVisible();
  await chips.getByRole("link", { name: c.clearAllFilters }).click();
  await expect(page.getByLabel(c.priceMin)).toHaveValue("");
});

test("catalogue columns can be switched on and off from the Columns menu", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue");
  const c = admin.catalogue;
  const header = (name: string) => page.getByRole("columnheader", { name, exact: true });
  await expect(header(c.columnLabels.gst)).toHaveCount(0);
  await page.getByRole("button", { name: c.columnsButton }).click();
  await page.getByRole("menuitemcheckbox", { name: c.columnLabels.gst }).click();
  await expect(header(c.columnLabels.gst)).toBeVisible();
  await page.getByRole("menuitemcheckbox", { name: c.columnLabels.stock }).click();
  await expect(header(c.columnLabels.stock)).toHaveCount(0);
  await expect(page).toHaveURL(/cols=/);
  // The arrows move a column: Brand goes one place to the left of Product's neighbour.
  const order = async () => (await page.getByRole("columnheader").allInnerTexts()).map((t) => t.trim().toLowerCase());
  const before = await order();
  const brandAt = before.indexOf(c.columnLabels.brand.toLowerCase());
  await page.getByRole("menuitem", { name: c.moveUp.replace("{label}", c.columnLabels.brand) }).click();
  await expect.poll(async () => (await order()).indexOf(c.columnLabels.brand.toLowerCase())).toBe(brandAt - 1);
  await expect(page).toHaveURL(/cols=/);
  await page.getByRole("menuitem", { name: c.columnsReset }).click();
  await expect(header(c.columnLabels.stock)).toBeVisible();
  await expect(header(c.columnLabels.gst)).toHaveCount(0);
});

test("the homepage category list has the same search bar", async ({ page, baseURL }) => {
  const adminSite = await import("../../src/content/admin-site");
  await signInAs(page, baseURL!, { role: "admin", adminRole: "content" });
  await page.goto("/admin/content/categories");
  const rows = page.locator("#admin-main tbody tr");
  const before = await rows.count();
  await page.getByRole("searchbox", { name: adminSite.adminCategories.searchLabel }).fill("zzzz-no-such-category");
  await expect(page).toHaveURL(/q=zzzz/);
  await expect(page.getByText(admin.common.noResults)).toBeVisible();
  expect(before).toBeGreaterThan(0);
});

test("Refresh reloads the catalogue list and keeps the filters", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue?q=e2e&perPage=50");
  await page.getByRole("button", { name: admin.common.refresh }).click();
  await expect(page.getByRole("button", { name: admin.common.refresh })).toBeEnabled();
  await expect(page).toHaveURL(/q=e2e/);
  await expect(page).toHaveURL(/perPage=50/);
  await expect(page.getByRole("searchbox", { name: admin.catalogue.searchLabel })).toHaveValue("e2e");
});

test("the categories list shows how many items each category has and links to them", async ({ page, baseURL }) => {
  const adminSite = await import("../../src/content/admin-site");
  const db = e2eDb();
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const base = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  await db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}cat-count-${token}`,
      name: `E2E Counted ${token}`,
      formId: base.id,
      description: "A product made by the category count e2e test.",
      packSize: "60 g",
      mrpPaise: 20_000,
      professionalPricePaise: 15_000,
      gstRate: 5,
      hsnCode: "30049011",
      stockItem: stockCreate("E2E Counted", 1),
    },
  });
  const form = await db.category.findUniqueOrThrow({
    where: { id: base.id },
    include: { _count: { select: { formProducts: true } } },
  });
  await signInAs(page, baseURL!, { role: "admin", adminRole: "content" });
  await page.goto("/admin/content/categories");
  await expect(page.getByRole("columnheader", { name: new RegExp(adminSite.adminCategories.columnLabels.items, "i") })).toBeVisible();
  const link = page.getByRole("link", { name: adminSite.adminHome.viewItems(form._count.formProducts, form.name), exact: true });
  await expect(link).toHaveText(String(form._count.formProducts));
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/admin/catalogue\\?form=${form.id}$`));
});
