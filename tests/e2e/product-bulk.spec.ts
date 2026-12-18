import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { productBulk as text } from "../../src/content/product-bulk";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { collectErrors, horizontalOverflow } from "./helpers";

// Bulk actions on the admin product list: tick products, update them
// together, then delete them. Products have slugs "e2e-..." so
// tests/e2e/cleanup.ts removes any left over.

test("an admin ticks products, updates them together and deletes them", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const make = (n: number) =>
    db.product.create({
      data: {
        slug: `${E2E_CONTENT_PREFIX}bulk-${n}-${token}`,
        name: `E2E Bulk ${n} ${token}`,
        formId: form.id,
        description: "Made by the bulk e2e test.",
        packSize: "60 g",
        mrpPaise: 20_000,
        professionalPricePaise: 15_000,
        gstRate: 5,
        hsnCode: "30049011",
        stockItem: stockCreate(`E2E Bulk ${n}`, 2),
      },
      select: { id: true, name: true },
    });
  const [one, two, three] = [await make(1), await make(2), await make(3)];

  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto(`/admin/catalogue?q=${encodeURIComponent(token)}`);
  await expect(page.getByRole("button", { name: text.update })).toHaveCount(0);

  // Tick two; the bar shows the count.
  await page.getByRole("checkbox", { name: text.selectRow(one.name) }).check();
  await page.getByRole("checkbox", { name: text.selectRow(two.name) }).check();
  await expect(page.getByRole("toolbar", { name: text.selected(2) })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  // Open in new tabs: one tab per ticked product, selection stays.
  await page.getByRole("button", { name: text.openInTabs }).click();
  await expect.poll(() => page.context().pages().length).toBe(3);
  await expect
    .poll(() => page.context().pages().map((tab) => tab.url()).filter((url) => /\/admin\/catalogue\/\d+\/edit/.test(url)).sort())
    .toEqual([`${baseURL}/admin/catalogue/${one.id}/edit`, `${baseURL}/admin/catalogue/${two.id}/edit`].sort());
  await page.bringToFront();
  await expect(page.getByRole("toolbar", { name: text.selected(2) })).toBeVisible();

  // Update: hide both and raise prices 10%.
  await page.getByRole("button", { name: text.update }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(text.updateDialog.fields.active).selectOption("no");
  await dialog.getByLabel(text.updateDialog.fields.pricePercent).fill("10");
  await dialog.getByRole("button", { name: text.updateDialog.apply }).click();
  await expect(page.getByText(text.done.updated(2, 0))).toBeVisible();
  const rows = await db.product.findMany({ where: { id: { in: [one.id, two.id, three.id] } }, orderBy: { id: "asc" } });
  expect(rows.map((p) => [p.active, p.mrpPaise])).toEqual([
    [false, 22_000],
    [false, 22_000],
    [true, 20_000],
  ]);
  await expect(page.getByRole("toolbar")).toHaveCount(0); // selection cleared

  // Select all on the page, then delete.
  await page.getByRole("checkbox", { name: text.selectAll }).check();
  await expect(page.getByRole("toolbar", { name: text.selected(3) })).toBeVisible();
  await page.getByRole("button", { name: text.delete }).click();
  await page.getByRole("dialog").getByRole("button", { name: text.deleteDialog.confirm }).click();
  await expect(page.getByText(text.done.deleted(3, 0))).toBeVisible();
  expect(await db.product.count({ where: { id: { in: [one.id, two.id, three.id] } } })).toBe(0);
  expect(errors).toEqual([]);
});
