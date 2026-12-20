import { stockCreate } from "../setup/stock-create";
import { randomInt } from "node:crypto";
import { test, expect, type Locator } from "@playwright/test";
import { admin } from "../../src/content/admin";
import { adminBulk } from "../../src/content/admin-bulk";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { png } from "./brand-helpers";
import { axeViolations, collectErrors, horizontalOverflow, openActionMenu } from "./helpers";

// Bulk photo upload: an admin searches for medicines, gives each photo a
// label variant and an image (one at a time and several at once), is stopped
// on a row without an image, and uploads the rest in one go. The products
// (slug "e2e-...") and their photos are removed by tests/e2e/cleanup.ts.

const text = admin.catalogue.bulkPhotos;

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

async function makeProduct(token: string, name: string, brandEligible: boolean) {
  const db = e2eDb();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  return db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}bulk-${name.toLowerCase()}-${token}`,
      name: `E2E Bulk ${name} ${token}`,
      formId: form.id,
      description: "A product made by the bulk photo e2e test.",
      packSize: "60 g",
      mrpPaise: 20_000,
      professionalPricePaise: 15_000,
      gstRate: 5,
      hsnCode: "30049011",
      stockItem: stockCreate(`E2E Bulk ${name}`, 2),
      ...(brandEligible
        ? { brandEligible: true, brandMinQty: 20, brandUnitPricePaise: 9_000, brandUnitLabel: "packs" }
        : {}),
    },
    select: { id: true, name: true },
  });
}

const file = (name: string) => ({ name, mimeType: "image/png", buffer: png });

test("an admin uploads many variant photos for several medicines at once", async ({
  page,
  baseURL,
}) => {
  const errors = collectErrors(page);
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const jar = await makeProduct(token, "Jar", true);
  const plain = await makeProduct(token, "Plain", false);
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });

  // The product's images section links here with the product chosen.
  await page.goto(`/admin/catalogue/${jar.id}/edit`);
  await page.getByRole("link", { name: admin.catalogue.images.bulkLink }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/catalogue/photos\\?product=${jar.id}$`));
  const section = page.locator("#admin-main").getByRole("region", { name: text.rowsLabel });
  const row = (n: number) => section.getByRole("row", { name: text.row(n), exact: true });
  const rows = section.getByRole("row", { name: /^Photo \d+$/ });
  const variant = (n: number) => row(n).getByRole("combobox", { name: text.variant(n), exact: true });
  const medicine = (n: number) => row(n).getByRole("combobox", { name: text.product(n), exact: true });
  await expect(medicine(1)).toHaveValue(jar.name);

  // The table starts with 10 rows; "Add 10 rows" adds 10 more.
  await expect(rows).toHaveCount(10);
  await section.getByRole("button", { name: text.addRows(10) }).click();
  await expect(rows).toHaveCount(20);
  await page.goto("/admin/catalogue/photos");
  await expect(rows).toHaveCount(10);

  // Search picks the medicine; the variant list is that product's.
  const picker = medicine(1);
  await picker.fill(`bulk jar ${token}`);
  const results = section.getByRole("listbox", { name: text.product(1) });
  await expect(results.getByRole("option")).toHaveCount(1);
  await results.getByRole("option", { name: jar.name }).click();
  await expect(picker).toHaveValue(jar.name);
  await variant(1).fill("Saffron Glow");
  await row(1).getByLabel(text.file(1), { exact: true }).setInputFiles(file("saffron.png"));
  await expect(row(1).getByText("saffron.png")).toBeVisible();

  // Row 2: the same medicine, another variant.
  await medicine(2).fill(`bulk jar ${token}`);
  await section.getByRole("listbox", { name: text.product(2) }).getByRole("option", { name: jar.name }).click();
  await variant(2).fill("Royal Maroon");
  await row(2).getByLabel(text.file(2), { exact: true }).setInputFiles(file("maroon.png"));

  // Several images at once go to the empty rows at the end; pick their medicine by hand.
  await section.getByLabel(text.addMany).setInputFiles([file("white.png")]);
  await expect(rows).toHaveCount(10);
  await expect(row(10).getByText("white.png")).toBeVisible();
  await medicine(10).fill(`bulk jar ${token}`);
  await section.getByRole("listbox", { name: text.product(10) }).getByRole("option", { name: jar.name }).click();
  await variant(10).fill("Minimal White");

  // Row 4 is for the other medicine (keyboard): no variants, so general.
  const picker4 = medicine(4);
  await picker4.fill(`bulk plain ${token}`);
  await picker4.press("Enter");
  await expect(picker4).toHaveValue(plain.name);
  await expect(variant(4)).toBeDisabled();
  await row(4).getByLabel(text.alt(4)).fill("Front of the plain pack");
  await row(4).getByLabel(text.file(4), { exact: true }).setInputFiles(file("other.png"));

  // A row with a medicine but no image stops the upload.
  await medicine(5).fill(`bulk plain ${token}`);
  await medicine(5).press("Enter");
  await section.getByRole("button", { name: text.upload(4) }).click();
  await expect(row(5).getByText(text.errors.file)).toBeVisible();
  expect(await e2eDb().productImage.count({ where: { productId: jar.id } })).toBe(0);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);

  await section.getByRole("button", { name: text.remove(5) }).click();
  await section.getByRole("button", { name: text.upload(4) }).click();
  await expect(section.getByRole("status")).toHaveText(text.summary(4, 0));
  await expect(section.getByText(text.status.done, { exact: true })).toHaveCount(4);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);

  const images = await e2eDb().productImage.findMany({
    where: { productId: { in: [jar.id, plain.id] } },
    orderBy: [{ productId: "asc" }, { sortOrder: "asc" }],
    select: { productId: true, variant: true, alt: true },
  });
  expect(images).toEqual([
    { productId: jar.id, variant: "saffron-glow", alt: `${jar.name}: Saffron Glow` },
    { productId: jar.id, variant: "royal-maroon", alt: `${jar.name}: Royal Maroon` },
    { productId: jar.id, variant: "minimal-white", alt: `${jar.name}: Minimal White` },
    { productId: plain.id, variant: null, alt: "Front of the plain pack" },
  ]);

  // Uploaded rows can be cleared.
  await section.getByRole("button", { name: text.clearDone }).click();
  await expect(section.getByText(text.status.done, { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("images can be dragged and dropped onto the bulk upload table", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue/photos");
  const section = page.locator("#admin-main").getByRole("region", { name: text.rowsLabel });
  const row = (n: number) => section.getByRole("row", { name: text.row(n), exact: true });
  const drop = async (target: Locator, names: string[]) => {
    const transfer = await page.evaluateHandle(
      async ({ names, bytes }) => {
        const data = new DataTransfer();
        for (const name of names) data.items.add(new File([new Uint8Array(bytes)], name, { type: "image/png" }));
        return data;
      },
      { names, bytes: [...png] },
    );
    await target.dispatchEvent("dragover", { dataTransfer: transfer });
    await target.dispatchEvent("drop", { dataTransfer: transfer });
  };
  // Dropped on a row's image: fills that row.
  await drop(row(3).locator("label").first(), ["one.png"]);
  await expect(row(3).getByText("one.png")).toBeVisible();
  // Dropped on the table: one new row per file (the empty last row is used first).
  await drop(section.locator("table"), ["two.png", "three.png"]);
  await expect(section.getByText("two.png")).toBeVisible();
  await expect(section.getByText("three.png")).toBeVisible();
});

test("Build Your Brand has export and import buttons for variant photos", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  const catalogue = admin.catalogue;

  await page.goto("/admin/catalogue/build-your-brand");
  const exportLink = (await openActionMenu(page, "Export")).getByRole("menuitem", { name: catalogue.exportVariantPhotos });
  await expect(exportLink).toHaveAttribute("href", "/admin/catalogue/export-images?line=brand&variants=1");
  await (await openActionMenu(page, "Import")).getByRole("menuitem", { name: catalogue.importVariantPhotos }).click();
  await expect(page).toHaveURL(/\/admin\/catalogue\/photos$/);

  // The shop line has no variants: no buttons, and the route refuses.
  await page.goto("/admin/catalogue");
  await expect((await openActionMenu(page, "Export")).getByRole("menuitem", { name: catalogue.exportVariantPhotos })).toHaveCount(0);
  expect((await page.request.get("/admin/catalogue/export-images?line=top&variants=1")).status()).toBe(404);
  const zip = await page.request.get("/admin/catalogue/export-images?line=brand&variants=1");
  expect(zip.status()).toBe(200);
  expect(zip.headers()["content-type"]).toContain("application/zip");
  expect(zip.headers()["content-disposition"]).toContain("variant-photos-build-your-brand");
});

test("the bulk upload switches between record view and image view", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto("/admin/catalogue/photos");
  const section = page.locator("#admin-main").getByRole("region", { name: text.rowsLabel });
  const views = section.getByRole("radiogroup", { name: adminBulk.view.label });
  const record = views.getByRole("radio", { name: adminBulk.view.record });
  const image = views.getByRole("radio", { name: adminBulk.view.image });

  // Record view is the default: a table, with the chosen file's name shown.
  await expect(record).toHaveAttribute("aria-checked", "true");
  await expect(section.getByRole("row", { name: text.row(1), exact: true })).toBeVisible();
  await section.getByLabel(text.file(1), { exact: true }).setInputFiles(file("lotus-front.png"));
  await expect(section.getByText("lotus-front.png")).toBeVisible();

  // Image view: the same rows as stacked fields around a 100 px picture box.
  await image.click();
  await expect(image).toHaveAttribute("aria-checked", "true");
  await expect(section.locator("table")).toHaveCount(0);
  const first = section.getByRole("listitem", { name: text.row(1), exact: true });
  await expect(first.getByText("lotus-front.png")).toBeVisible();
  const box = await first.locator("img").boundingBox();
  expect(Math.round(box!.width)).toBe(100);
  expect(Math.round(box!.height)).toBe(100);
  await expect(first.getByRole("combobox", { name: text.product(1), exact: true })).toBeVisible();
  await expect(first.getByLabel(text.variant(1), { exact: true })).toBeVisible();
  await expect(first.getByLabel(text.alt(1), { exact: true })).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  // The choice is remembered, and the file is kept when switching back.
  await page.reload();
  await expect(section.getByRole("radiogroup", { name: adminBulk.view.label }).getByRole("radio", { name: adminBulk.view.image })).toHaveAttribute("aria-checked", "true");
  await section.getByRole("radio", { name: adminBulk.view.record }).click();
  await expect(section.getByRole("row", { name: text.row(1), exact: true })).toBeVisible();
});

test("a row can be duplicated for another image of the same medicine", async ({ page, baseURL }) => {
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const jar = await makeProduct(token, "Clone", true);
  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto(`/admin/catalogue/photos?product=${jar.id}`);
  const section = page.locator("#admin-main").getByRole("region", { name: text.rowsLabel });
  const rows = section.getByRole("row", { name: /^Photo \d+$/ });
  await section.getByRole("combobox", { name: text.variant(1), exact: true }).fill("Teal");
  await section.getByLabel(text.alt(1), { exact: true }).fill("Front view");
  await section.getByLabel(text.file(1), { exact: true }).setInputFiles(file("teal.png"));
  await expect(rows).toHaveCount(10);

  await section.getByRole("button", { name: text.clone(1), exact: true }).click();
  await expect(rows).toHaveCount(11);
  // The copy sits right below, with the same medicine, variant and description, and no image.
  await expect(section.getByRole("combobox", { name: text.product(2), exact: true })).toHaveValue(jar.name);
  await expect(section.getByRole("combobox", { name: text.variant(2), exact: true })).toHaveValue("Teal");
  await expect(section.getByLabel(text.alt(2), { exact: true })).toHaveValue("Front view");
  await expect(section.getByRole("row", { name: text.row(2), exact: true }).getByText("teal.png")).toHaveCount(0);
  await expect(section.getByRole("row", { name: text.row(1), exact: true }).getByText("teal.png")).toBeVisible();
});
