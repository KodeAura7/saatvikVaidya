import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { catalogue } from "../../src/content/catalogue";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb } from "./auth-helpers";

// A "Coming soon" product is on the site but has no price and can't be bought.
// The product (slug "e2e-...") is removed by tests/e2e/cleanup.ts.

test("a Coming soon product shows no price and no Add to cart", async ({ page }) => {
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const name = `E2E Soon ${token}`;
  const slug = `${E2E_CONTENT_PREFIX}soon-${token}`;
  await db.product.create({
    data: {
      slug,
      name,
      formId: form.id,
      description: "A product made by the coming soon e2e test.",
      packSize: "60 g",
      mrpPaise: 0,
      professionalPricePaise: 0,
      gstRate: 5,
      hsnCode: "30049011",
      comingSoon: true,
      stockItem: stockCreate("E2E Soon", 5),
    },
  });
  await page.goto(`/products/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText(catalogue.v3.priceTba).first()).toBeVisible();
  await expect(page.getByText(catalogue.v3.comingSoonNote)).toBeVisible();
  await expect(page.getByRole("button", { name: /add to/i })).toHaveCount(0);
  await expect(page.getByText("₹0")).toHaveCount(0);
});
