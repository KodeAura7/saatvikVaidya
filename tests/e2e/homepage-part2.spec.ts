import { test, expect } from "@playwright/test";
import { collectErrors, horizontalOverflow } from "./helpers";

// Lower part of the homepage. Runs in both projects (375 and 1280 px). UI v3
// removed the v2 sections, so this now checks the nav and that they stay gone.

test.describe("Homepage part 2 (bottom half)", () => {
  test("the v2 sections below the cards are gone", async ({ page }) => {
    await page.goto("/");
    for (const id of ["launch", "brands", "courses", "coins", "feedback", "track", "why"]) {
      await expect(page.locator(`#${id}`)).toHaveCount(0);
    }
  });

  test("nav rail includes all sections", async ({ page, isMobile }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: /sections/i });

    // v2 rail links to pages, not to homepage sections. On phones the bottom
    // dock has Quiz & Win, Coins and Order, so the rail leaves those out.
    // UI v3: Quiz & Win, Coins and Track Order moved to the Practice desk row.
    for (const name of [
      "Dr. Talk",
      "Build Your Brand",
      "Top Brands",
      "Courses",
      "Real Feedback",
      "Partner & Grow",
      "Why Saatvik",
    ]) {
      await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    }
    const desk = page.getByRole("navigation", { name: "Practice desk" });
    if (isMobile) await expect(desk).toBeHidden();
    else {
      for (const name of ["Coins", "Quiz & Win", "Track Order"]) {
        await expect(desk.getByRole("link", { name, exact: true })).toBeVisible();
      }
    }
  });

  test("signed out: no coin pill in the header", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("banner").getByRole("link", { name: /^[\d,]+ Saatvik Coins$/ }),
    ).toHaveCount(0);
  });

  test("doesn't scroll sideways", async ({ page }) => {
    await page.goto("/");
    expect(await horizontalOverflow(page)).toBe(0);
  });

  test("no console errors", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
});
