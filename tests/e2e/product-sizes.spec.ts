import { randomInt } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { admin } from "../../src/content/admin";
import { catalogue } from "../../src/content/catalogue";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Product sizes: an admin adds a 500 gm size to a 1 kg product in the Sizes
// panel; the shop and Build Your Brand then list it once ("1 kg · also in
// 500 gm") and each size's page has a size picker leading to the other, with
// that size's own price and minimum. Products ("e2e-...") are removed by
// tests/e2e/cleanup.ts.

const text = admin.catalogue.sizes;

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

async function makeKiloProduct() {
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  return db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}size-${token}`,
      name: `E2E Size Chyawanprash ${token}`,
      formId: form.id,
      description: "A product made by the product sizes e2e test.",
      packSize: "1 kg",
      mrpPaise: 48_000,
      professionalPricePaise: 28_800,
      gstRate: 5,
      hsnCode: "30049011",
      stockItem: stockCreate("E2E Size", 50),
      brandEligible: true,
      brandMinQty: 15,
      brandUnitPricePaise: 28_800,
      brandUnitLabel: "jars",
    },
    select: { id: true, slug: true, name: true },
  });
}

async function checkPage(page: Page, errors: string[]) {
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
}

test("an admin adds a size and buyers pick it on the shop and Build Your Brand pages", async ({
  page,
  baseURL,
}) => {
  const errors = collectErrors(page);
  const product = await makeKiloProduct();
  // A new size's slug is its name and pack.
  const sizeSlug = `${product.name.toLowerCase().replace(/ /g, "-")}-500-gm`;
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });

  await page.goto(`/admin/catalogue/${product.id}/edit`);
  await page.getByRole("tab", { name: admin.catalogue.tabs.sizes }).click();
  const panel = page.locator("#admin-main").getByRole("region", { name: text.title });
  await expect(panel.getByText(text.single)).toBeVisible();
  const add = panel.getByRole("form", { name: text.addTitle });
  await add.getByLabel(text.packSize).fill("500 gm");
  await add.getByLabel(text.mrp).fill("255");
  await add.getByLabel(text.professional).fill("153");
  await add.getByLabel(text.brandPrice).fill("153");
  await add.getByLabel(text.brandMinQty).fill("24");
  await add.getByRole("button", { name: text.add }).click();
  await expect(panel.getByText(text.notices.added)).toBeVisible();
  const rows = panel.getByTestId("size-row");
  await expect(rows).toHaveCount(2);
  // Smallest MRP first: the new 500 gm, then the 1 kg (main, this product).
  await expect(rows.nth(0)).toContainText("500 gm");
  await expect(rows.nth(1)).toContainText("1 kg");
  await expect(rows.nth(1).getByText(text.main, { exact: true })).toBeVisible();
  await checkPage(page, errors);

  // Shop: one card for both sizes, then the picker on the product page.
  await page.goto(`/products?q=${encodeURIComponent(product.name)}`);
  const cards = page
    .getByRole("list", { name: new RegExp(`for “${product.name}”`) })
    .getByRole("listitem");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText(catalogue.card.alsoIn("1 kg", ["500 gm"]));
  await page.goto(`/products/${product.slug}`);
  const shopSizes = page.getByRole("navigation", { name: catalogue.sizes.choose });
  await expect(shopSizes.getByRole("link", { name: "1 kg" })).toHaveAttribute("aria-current", "page");
  await shopSizes.getByRole("link", { name: "500 gm" }).click();
  await expect(page).toHaveURL(new RegExp(`/products/${sizeSlug}$`));
  await expect(shopSizes.getByRole("link", { name: "500 gm" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("₹255").first()).toBeVisible();
  await checkPage(page, errors);

  // Build Your Brand: the picker shows each size's own batch and rate.
  await page.goto(`/launch/${product.slug}`);
  const brandSizes = page.getByRole("navigation", { name: catalogue.sizes.choose });
  await expect(page.getByText("15 jars")).toBeVisible();
  await brandSizes.getByRole("link", { name: "500 gm" }).click();
  await expect(page).toHaveURL(new RegExp(`/launch/${sizeSlug}$`));
  await expect(page.getByText("24 jars")).toBeVisible();
  await expect(page.getByText("₹153 / unit")).toBeVisible();
  await checkPage(page, errors);
});
