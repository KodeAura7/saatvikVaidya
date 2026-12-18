import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { brandVariantsBulk as text } from "../../src/content/brand-variants-bulk";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { horizontalOverflow } from "./helpers";

// /admin/catalogue/build-your-brand/variants: products grouped by item;
// variants renamed, recoloured and removed in bulk. Slugs start "e2e-".

test("an admin changes and removes variants of several products at once", async ({ page, baseURL }) => {
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const make = async (n: number) => {
    const product = await db.product.create({
      data: {
        slug: `${E2E_CONTENT_PREFIX}variants-${n}-${token}`,
        name: `E2E Variants ${n} ${token}`,
        formId: form.id,
        brandEligible: true,
        description: "Made by the bulk variants e2e test.",
        packSize: "60 g",
        mrpPaise: 20_000,
        professionalPricePaise: 15_000,
        gstRate: 5,
        hsnCode: "30049011",
        stockItem: stockCreate(`E2E Variants ${n}`, 2),
      },
      select: { id: true, name: true },
    });
    await db.productVariant.createMany({
      data: [
        { productId: product.id, key: "classic-green", name: "Green", style: "classic-green", sortOrder: 10 },
        { productId: product.id, key: "saffron-glow", name: "Saffron", style: "saffron-glow", sortOrder: 20 },
      ],
    });
    return product;
  };
  const [one, two] = [await make(1), await make(2)];

  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto(`/admin/catalogue/build-your-brand/variants?q=${encodeURIComponent(token)}`);
  await expect(page.getByText(text.count(2, 2))).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  // Rename one variant by hand in the first product.
  await page.getByLabel(text.group.variantName(one.name)).first().fill("Forest");
  await expect(page.getByText(text.bar.changed(1))).toBeVisible();

  // Remove "Saffron" from both products at once.
  await page.getByRole("checkbox", { name: text.group.selectAll }).check();
  await page.getByRole("combobox", { name: text.mass.variantName, exact: true }).fill("Saffron");
  await page.getByRole("button", { name: text.mass.apply }).click();
  await expect(page.getByText(text.mass.result(2, 0, 0))).toBeVisible();
  await expect(page.getByText(text.bar.changed(2))).toBeVisible();
  await expect(page.getByText(text.bar.removing(2))).toBeVisible();

  // Nothing is written until Save.
  expect(await db.productVariant.count({ where: { productId: { in: [one.id, two.id] } } })).toBe(4);
  await page.getByRole("button", { name: text.bar.save }).click();
  await expect(page.getByText(text.result.saved(2), { exact: true })).toBeVisible();

  const rows = await db.productVariant.findMany({ where: { productId: { in: [one.id, two.id] } }, orderBy: [{ productId: "asc" }] });
  expect(rows.map((r) => [r.productId, r.key, r.name])).toEqual([
    [one.id, "classic-green", "Forest"],
    [two.id, "classic-green", "Green"],
  ]);

  // The last variant of a product cannot be removed.
  await page.getByRole("checkbox", { name: text.group.selectAll }).check();
  await page.getByRole("combobox", { name: text.mass.variantName, exact: true }).fill("Green");
  await page.getByRole("button", { name: text.mass.apply }).click();
  await expect(page.getByText(text.mass.result(0, 1, 1))).toBeVisible();
});

test("the bulk variants page fits a phone", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue/build-your-brand/variants");
  await expect(page.getByRole("heading", { name: text.title })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
});
