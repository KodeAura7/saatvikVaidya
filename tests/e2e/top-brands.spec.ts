import { test, expect } from "@playwright/test";
import { catalogue as copy } from "../../src/content/catalogue";
import { horizontalOverflow } from "./helpers";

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
    await rail.getByRole("link", { name: /Tablets & capsules/ }).click();
    await expect(page).toHaveURL(/form=tabs/);
    await expect(rail.getByRole("link", { name: /Tablets & capsules/ })).toHaveAttribute("aria-current", "true");

    // A care area keeps the form group.
    await page.getByLabel(copy.filters.area).selectOption({ index: 1 });
    await expect(page).toHaveURL(/form=tabs/);
    await expect(page).toHaveURL(/area=/);
  });

  test("brand tab shows only that brand's tiles with the v10 details", async ({ page }) => {
    await page.goto("/products?brand=pranacharya");
    const tiles = page.getByRole("main").locator("ul.svs-grid > li");
    await expect(tiles.first()).toBeVisible();
    const first = tiles.first();
    await expect(first.locator(".svs-badge")).toHaveText("Pranacharya");
    await expect(first.locator("h3")).not.toBeEmpty();
    await expect(first.locator(".svs-cardprice small").first()).toContainText("MRP");
    await expect(first.getByRole("link", { name: /Select a pack of/ })).toBeVisible();
    // No quantity stepper or add-to-order button on a tile.
    await expect(first.getByRole("button")).toHaveCount(0);
    expect(await horizontalOverflow(page)).toBe(0);
  });

  test("Select pack opens the product page", async ({ page }) => {
    await page.goto("/products?brand=flowgra");
    await page.locator("ul.svs-grid > li").first().getByRole("link", { name: /Select a pack of/ }).click();
    await expect(page).toHaveURL(/\/products\/[a-z0-9-]+$/);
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
});
