import { test, expect } from "@playwright/test";
import { catalogue as copy } from "../../src/content/catalogue";
import { randomInt } from "node:crypto";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb } from "./auth-helpers";
import { horizontalOverflow } from "./helpers";

/** A product of the given brand (slug "e2e-...", removed by tests/e2e/cleanup.ts). */
async function makeBrandProduct(brandKey: string, withAreas = false) {
  const db = e2eDb();
  const areas = withAreas ? await db.category.findMany({ where: { kind: "PRACTICE_AREA", active: true }, take: 2, orderBy: { id: "asc" } }) : [];
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const brand = await db.brand.findUniqueOrThrow({ where: { key: brandKey } });
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  return db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}tb-${token}`,
      name: `E2E Brand Vati ${token}`,
      brandId: brand.id,
      formId: form.id,
      description: "A product made by the Top Brands e2e test.",
      packSize: "60 tablets",
      mrpPaise: 32_000,
      professionalPricePaise: 24_000,
      gstRate: 5,
      hsnCode: "30049011",
      moq: 1,
      stockItem: stockCreate(`E2E Brand Vati ${token}`, 20),
      ...(areas.length > 0 && { practiceAreas: { connect: areas.map((area) => ({ id: area.id })) } }),
    },
    select: { name: true, slug: true },
  });
}

// Top Brands (/products) laid out like Build Your Brand: steps bar states,
// the full-height category rail with icons and counts, sort / pack strip and
// the care-area row beside it, and tiles with only photo, brand, name, pack,
// MRP and "Select pack".

test.describe("Top Brands page", () => {
  test("steps bar shows an active step and pending steps", async ({ page }) => {
    await page.goto("/products");
    const steps = page.getByRole("list", { name: copy.listing.stepsLabel });
    await expect(steps.locator("li").nth(0)).toHaveAttribute("data-state", "active");
    await expect(steps.locator("li").nth(1)).toHaveAttribute("data-state", "pending");
    await expect(steps.locator("li").nth(2)).toHaveAttribute("data-state", "pending");
  });

  test("rail, pack strip and care-area filter work and keep each other", async ({ page }) => {
    await makeBrandProduct("pranacharya", true); // so there are care areas to choose
    await page.goto("/products");
    const rail = page.getByRole("complementary", { name: copy.filters.formsLabel });
    await expect(rail.locator(".sv-side-icon").first()).toBeVisible();
    await expect(rail.locator(".sv-side-count").first()).toBeVisible();
    await expect(page.getByText(copy.v3.topic)).toBeVisible();

    // The rail sits beside the sort strip and the results (not above them).
    const railBox = await rail.boundingBox();
    const stripBox = await page.locator(".svs-strip").boundingBox();
    const viewportWidth = page.viewportSize()?.width ?? 0;
    if (viewportWidth >= 821) expect(stripBox!.x).toBeGreaterThan(railBox!.x + railBox!.width - 1);

    // A form group narrows the list; the "All" link resets it.
    const firstRow = rail.locator("a[href*='form=']").first();
    await firstRow.click();
    await expect(page).toHaveURL(/form=/);
    await expect(rail.locator("a[aria-current='true']").first()).toBeVisible();

    // Care areas are ticked from a list, any number at once, and keep the form group.
    const areas = page.getByRole("button", { name: new RegExp(`^${copy.filters.area}`) });
    await areas.click();
    const boxes = page.getByRole("group", { name: copy.v3.topic }).getByRole("checkbox");
    await boxes.nth(0).check();
    await expect(page).toHaveURL(/form=/);
    await expect(page).toHaveURL(/area=/);
    if ((await boxes.count()) > 1) {
      await boxes.nth(1).check();
      await expect.poll(() => new URL(page.url()).searchParams.getAll("area").length).toBe(2);
      await expect(page.getByRole("group", { name: copy.v3.topic }).getByRole("checkbox", { checked: true })).toHaveCount(2);
    }
  });

  test("brand tab shows only that brand's tiles with the v10 details", async ({ page }) => {
    const product = await makeBrandProduct("pranacharya");
    await page.goto(`/products?brand=pranacharya&q=${encodeURIComponent(product.name)}`);
    const tiles = page.getByRole("main").locator("ul.svs-grid > li");
    await expect(tiles.first()).toBeVisible();
    const first = tiles.first();
    await expect(first.locator("h3")).toHaveText(product.name);
    await expect(first.locator(".svs-badge")).toHaveText("Pranacharya");
    await expect(first.locator("h3")).not.toBeEmpty();
    await expect(first.locator(".svs-cardprice small").first()).toContainText("MRP");
    await expect(first.getByRole("link", { name: /Select a pack of/ })).toBeVisible();
    // No quantity stepper or add-to-order button on a tile.
    await expect(first.getByRole("button")).toHaveCount(0);
    expect(await horizontalOverflow(page)).toBe(0);
  });

  test("Select pack opens the product page", async ({ page }) => {
    const product = await makeBrandProduct("flowgra");
    await page.goto(`/products?brand=flowgra&q=${encodeURIComponent(product.name)}`);
    await page.locator("ul.svs-grid > li").first().getByRole("link", { name: /Select a pack of/ }).click();
    await expect(page).toHaveURL(new RegExp(`/products/${product.slug}$`));
  });

  test("Show more products adds the next page instead of paging", async ({ page }) => {
    await page.goto("/products");
    const tiles = page.locator("ul.svs-grid > li");
    const before = await tiles.count();
    await expect(page.getByRole("link", { name: /^Next/ })).toHaveCount(0);
    await page.getByRole("link", { name: copy.v3.showMore }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect.poll(() => tiles.count()).toBeGreaterThan(before);
  });

  for (const [path, title] of [
    ["/products", "टॉप ब्रांड्स"],
    ["/launch", "अपना ब्रांड बनाएँ"],
  ] as const) {
    test(`the Hindi button in the ${path} banner switches the page to Hindi and back`, async ({ page }) => {
      await page.goto(path);
      const toggle = page.locator(".svs-head button.svs-lang");
      await expect(toggle).toHaveText("हिन्दी");
      await toggle.click();
      await expect(page.locator(".svs-head h1")).toHaveText(title);
      await expect(toggle).toHaveText("English");
      await toggle.click();
      await expect(toggle).toHaveText("हिन्दी");
    });
  }
});

// Filters, search and sort update the list in place: no page reload, and the
// page stays where it was scrolled.
test("search, sort and rail links change the list without reloading the page", async ({ page }) => {
  await makeBrandProduct("pranacharya"); // so the rail has a category to click
  await page.goto("/products");
  await page.evaluate(() => {
    (window as unknown as { __kept: boolean }).__kept = true;
  });
  const kept = () => page.evaluate(() => (window as unknown as { __kept?: boolean }).__kept === true);

  // Search (Enter in the box).
  const search = page.getByRole("searchbox", { name: copy.filters.searchLabel });
  await search.fill("zzzz-no-such-product");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=zzzz-no-such-product/);
  expect(await kept()).toBe(true);

  // Sort (a select that submits itself).
  await page.getByLabel(copy.filters.sort).selectOption("name");
  await expect(page).toHaveURL(/sort=name/);
  await expect(page).toHaveURL(/q=zzzz-no-such-product/);
  expect(await kept()).toBe(true);

  // A rail link keeps the other filters, and the scroll position stays.
  await page.evaluate(() => window.scrollTo(0, 300));
  const before = await page.evaluate(() => window.scrollY);
  const rail = page.getByRole("complementary", { name: copy.filters.formsLabel });
  await rail.getByRole("link").nth(1).click();
  await expect(page).toHaveURL(/form=/);
  expect(await kept()).toBe(true);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(40);
});
