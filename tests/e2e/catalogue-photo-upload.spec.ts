import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { admin } from "../../src/content/admin";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { png } from "./brand-helpers";

// The catalogue row's "Add photo": pick an image, check the details, upload.
// The product (slug "e2e-...") is removed by tests/e2e/cleanup.ts.

const text = admin.catalogue.photoUpload;

test("an admin adds a photo to a product from the catalogue list", async ({ page, baseURL }) => {
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const name = `E2E Row Photo ${token}`;
  const product = await db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}row-photo-${token}`,
      name,
      formId: form.id,
      description: "A product made by the row photo e2e test.",
      packSize: "60 g",
      mrpPaise: 20_000,
      professionalPricePaise: 15_000,
      gstRate: 5,
      hsnCode: "30049011",
      stockItem: stockCreate("E2E Row Photo", 2),
    },
    select: { id: true },
  });
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto(`/admin/catalogue?q=${encodeURIComponent(name)}`);
  await page.getByRole("button", { name: `${text.button}: ${name}` }).click();
  const dialog = page.getByRole("dialog");
  // Nothing chosen: asked to pick an image first.
  await dialog.getByRole("button", { name: text.submit }).click();
  await expect(dialog.getByText(text.pick)).toBeVisible();
  await dialog.getByLabel(text.file, { exact: true }).setInputFiles({ name: "pack.png", mimeType: "image/png", buffer: png });
  await dialog.getByLabel(text.alt).fill("Front of the row photo pack");
  await dialog.getByRole("button", { name: text.submit }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(() => e2eDb().productImage.findMany({ where: { productId: product.id }, select: { alt: true, variant: true } }))
    .toEqual([{ alt: "Front of the row photo pack", variant: null }]);
});
