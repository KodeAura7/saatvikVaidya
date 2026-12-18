import { readFile } from "node:fs/promises";
import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { admin } from "../../src/content/admin";
import { productImport as text } from "../../src/content/product-import";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { collectErrors, horizontalOverflow, openActionMenu } from "./helpers";

// Product CSV import: upload, match columns, edit a row in the table, fix a
// problem the check finds, import. Products have slugs "e2e-..." so
// tests/e2e/cleanup.ts removes them.

test("an admin imports products from a CSV, mapping columns and editing rows", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const brand = await db.brand.findFirstOrThrow({ where: { active: true } });
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const nameA = `${E2E_CONTENT_PREFIX}Import A ${token}`;
  const nameB = `${E2E_CONTENT_PREFIX}Import B ${token}`;
  // Headings in a different order and wording from the product form on purpose.
  const csv = [
    "Label,Cost,Maker,Type,Size,About",
    `${nameA},"₹1,200",${brand.name},${form.name},60 tablets,Imported A`,
    `${nameB},300,Unknown Maker,${form.name},100 g,Imported B`,
  ].join("\n");

  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue");
  await (await openActionMenu(page, "Import")).getByRole("menuitem", { name: text.importLink }).click();
  await expect(page).toHaveURL(/\/admin\/catalogue\/import\?line=top$/);

  // 1. Upload.
  await page.getByLabel(text.upload.fileLabel).setInputFiles({
    name: "products.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await page.getByRole("button", { name: text.upload.submit }).click();

  // 2. Match columns: the next button waits for the needed fields.
  const next = page.getByRole("button", { name: text.map.next });
  await expect(page.getByRole("heading", { name: text.map.title })).toBeVisible();
  await expect(next).toBeDisabled();
  const pick = (field: keyof typeof text.fields, column: string) =>
    page.getByLabel(text.fields[field], { exact: false }).first().selectOption({ label: column });
  await pick("name", "Label");
  await pick("mrp", "Cost");
  await pick("brand", "Maker");
  await pick("form", "Type");
  await pick("packSize", "Size");
  await pick("description", "About");
  await expect(next).toBeEnabled();
  await next.click();

  // 3. The table holds both rows; row 2's brand is wrong.
  await expect(page.getByRole("heading", { name: text.review.title })).toBeVisible();
  await expect(page.getByLabel(text.review.cell(text.fields.name, 1))).toHaveValue(nameA);
  await expect(page.getByRole("button", { name: text.review.import(2) })).toBeDisabled();
  await page.getByRole("button", { name: text.review.check }).click();
  await expect(page.getByText(text.review.summary(1, 1))).toBeVisible();
  await expect(page.getByText(text.errors.brand)).toBeVisible();

  // Editing a cell makes the check stale; fix the brand, check again.
  await page.getByLabel(text.review.cell(text.fields.brand, 2)).selectOption({ label: brand.name });
  await expect(page.getByRole("button", { name: text.review.import(2) })).toBeDisabled();
  await page.getByLabel(text.review.cell(text.fields.packSize, 2)).fill("120 g");
  await page.getByRole("button", { name: text.review.check }).click();
  await expect(page.getByText(text.review.summary(2, 0))).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  // 4. Import.
  await page.getByRole("button", { name: text.review.import(2) }).click();
  await expect(page.getByText(text.done.title(2))).toBeVisible();
  const added = await db.product.findMany({
    where: { name: { in: [nameA, nameB] } },
    orderBy: { name: "asc" },
  });
  expect(added.map((p) => [p.mrpPaise, p.packSize, p.brandEligible])).toEqual([
    [120_000, "60 tablets", false],
    [30_000, "120 g", false],
  ]);

  // Export the shop's products: the file holds both and the import's headings.
  await page.goto("/admin/catalogue");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    (async () => (await openActionMenu(page, "Export")).getByRole("menuitem", { name: text.exportLink }).click())(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^products-top-brands-\d{4}-\d{2}-\d{2}\.csv$/);
  const exported = (await readFile((await download.path())!, "utf8"));
  expect(exported).toContain(nameA);
  expect(exported).toContain(nameB);
  expect(exported.split("\r\n")[0]).toContain("professionalPrice");

  // Delete one of them from the catalogue list, after confirming.
  await page.goto(`/admin/catalogue?q=${encodeURIComponent(token)}`);
  await page.getByRole("button", { name: `${admin.common.delete} ${nameA}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: admin.common.confirmDelete.confirm }).click();
  await expect(page).toHaveURL(/notice=deleted/);
  expect(await db.product.count({ where: { name: nameA } })).toBe(0);
  expect(await db.product.count({ where: { name: nameB } })).toBe(1);
  expect(errors).toEqual([]);
});
