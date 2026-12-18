import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { brandVariantsBulk as text } from "../../src/content/brand-variants-bulk";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { png } from "./brand-helpers";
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
  await page.goto("/admin/catalogue/build-your-brand/variants");
  const search = page.getByRole("searchbox", { name: text.filters.search });

  // Search several products at once, separated by commas.
  await search.fill(`${one.name}, ${two.name}`);
  await expect(page.getByText(text.filters.count(2, await db.product.count({ where: { brandEligible: true, isSample: false } })))).toBeVisible();

  // Edit the first product, then search for another one: the edit is kept, no save needed.
  await page.getByLabel(text.group.variantName(1, one.name)).fill("Forest");
  await expect(page.getByText(text.bar.changed(1, 0))).toBeVisible();
  await search.fill(two.name);
  await expect(page.getByLabel(text.group.variantName(1, one.name))).toHaveCount(0);
  await expect(page.getByText(text.bar.changed(1, 1))).toBeVisible();

  // Remove "Saffron" from both products at once.
  await search.fill(`${one.name}, ${two.name}`);
  await page.getByRole("button", { name: text.mass.button }).click();
  await page.getByRole("checkbox", { name: text.group.selectAll }).check();
  await page.getByRole("combobox", { name: text.mass.variantName, exact: true }).fill("Saffron");
  await page.getByRole("button", { name: text.mass.apply }).click();
  await expect(page.getByText(text.mass.result(2, 0, 0))).toBeVisible();
  await expect(page.getByText(text.bar.changed(2, 0))).toBeVisible();
  await expect(page.getByText(text.bar.removing(2))).toBeVisible();

  // Nothing is written until Save.
  expect(await db.productVariant.count({ where: { productId: { in: [one.id, two.id] } } })).toBe(4);
  await page.getByRole("button", { name: text.bar.save }).click();
  await expect(page.getByText(text.result.saved(2), { exact: true })).toBeVisible();
  // The filters stay after saving.
  await expect(search).toHaveValue(`${one.name}, ${two.name}`);
  await expect(page).toHaveURL(/q=/);

  const rows = await db.productVariant.findMany({ where: { productId: { in: [one.id, two.id] } }, orderBy: [{ productId: "asc" }] });
  expect(rows.map((r) => [r.productId, r.key, r.name])).toEqual([
    [one.id, "classic-green", "Forest"],
    [two.id, "classic-green", "Green"],
  ]);

  // The last variant of a product cannot be removed.
  await page.getByRole("combobox", { name: text.mass.variantName, exact: true }).fill("Green");
  await page.getByRole("button", { name: text.mass.apply }).click();
  await expect(page.getByText(text.mass.result(0, 1, 1))).toBeVisible();

  // The system filter narrows the list; reset brings the products back.
  await page.getByRole("button", { name: text.filters.systems.UNANI, exact: true }).click();
  await expect(page.getByText(text.noResults)).toBeVisible();
  await page.getByRole("button", { name: text.filters.reset }).click();
  await expect(search).toHaveValue("");
});

test("the bulk variants page fits a phone", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue/build-your-brand/variants");
  await expect(page.getByRole("heading", { name: text.title })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
});

test("a new variant with its image is added from the end of a product's row", async ({ page, baseURL }) => {
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const product = await db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}variants-new-${token}`,
      name: `E2E Variants New ${token}`,
      formId: form.id,
      brandEligible: true,
      description: "Made by the bulk variants e2e test.",
      packSize: "60 g",
      mrpPaise: 20_000,
      professionalPricePaise: 15_000,
      gstRate: 5,
      hsnCode: "30049011",
      stockItem: stockCreate("E2E Variants New", 2),
    },
    select: { id: true, name: true },
  });
  await db.productVariant.create({
    data: { productId: product.id, key: "classic-green", name: "Green", style: "classic-green", sortOrder: 10 },
  });
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue/build-your-brand/variants");
  await page.getByRole("searchbox", { name: text.filters.search }).fill(product.name);

  // An unsaved edit on the same product is kept when the new variant is added.
  await page.getByLabel(text.group.variantName(1, product.name)).fill("Forest");
  await page.getByLabel(text.group.newName(product.name)).fill("Ocean");
  await page.getByLabel(text.group.newImage(product.name), { exact: true }).setInputFiles({ name: "ocean.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: text.group.newAddFor(product.name) }).click();
  await expect(page.getByText(text.group.newAdded, { exact: true }).first()).toBeVisible();
  await expect(page.getByLabel(text.group.variantName(2, product.name))).toHaveValue("Ocean");
  await expect(page.getByLabel(text.group.variantName(1, product.name))).toHaveValue("Forest");
  await expect(page.getByRole("img", { name: /Ocean/ })).toBeVisible();
  const saved = await db.productVariant.findMany({ where: { productId: product.id }, orderBy: { sortOrder: "asc" } });
  expect(saved.map((v) => v.name)).toEqual(["Green", "Ocean"]);
  expect(await db.productImage.count({ where: { productId: product.id, variant: saved[1].key } })).toBe(1);

  // Saving the edit keeps the new variant.
  await page.getByRole("button", { name: text.bar.save, exact: true }).click();
  await expect(page.getByText(text.bar.nothing)).toBeVisible();
  const after = await db.productVariant.findMany({ where: { productId: product.id }, orderBy: { sortOrder: "asc" } });
  expect(after.map((v) => v.name)).toEqual(["Forest", "Ocean"]);

  // The same name again is refused.
  await page.getByLabel(text.group.newName(product.name)).fill("ocean");
  await page.getByRole("button", { name: text.group.newAddFor(product.name) }).click();
  await expect(page.getByText(text.group.newFailed.duplicate)).toBeVisible();
});
