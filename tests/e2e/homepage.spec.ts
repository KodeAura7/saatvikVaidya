import { test, expect } from "@playwright/test";
import { collectErrors, horizontalOverflow } from "./helpers";

// Top half of the homepage (A7). Runs in both projects (375 and 1280 px).

test.describe("Homepage sections (A7)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("hero shows the UI v3 headline, two actions and the photo", async ({
    page,
  }) => {
    const hero = page.locator("#top");
    await expect(hero).toBeVisible();
    await expect(
      hero.getByRole("heading", {
        level: 1,
        name: /A professional home for\s*AYUSH doctors\./,
      }),
    ).toBeVisible();
    await expect(hero.getByRole("link", { name: "Enter Dr. Talk" })).toHaveAttribute(
      "href",
      "/doctor-talk",
    );
    await expect(hero.getByRole("link", { name: /Explore courses/ })).toHaveAttribute(
      "href",
      "/courses",
    );
    await expect(hero.getByRole("img")).toBeVisible();
  });

  test("the tiles, practice desk and cards link to the main areas", async ({
    page,
  }) => {
    const tiles = page.locator("#explore-saatvik");
    for (const [name, href] of [
      ["Dr. Talk", "/doctor-talk"],
      ["Courses", "/courses"],
      ["Build Your Brand", "/launch"],
      ["Top Brands", "/products"],
      ["Partner & Grow", "/partner"],
      ["Real Feedback", "/feedback"],
    ]) {
      await expect(
        tiles.getByRole("link", { name: new RegExp(`^${name}`) }),
      ).toHaveAttribute("href", href);
    }
    const desk = page.locator("section[aria-labelledby=desk-title]");
    await expect(desk.getByRole("link", { name: "My Orders" })).toHaveAttribute(
      "href",
      "/orders",
    );
    // Not built yet: a "Soon" tag, not a link.
    await expect(desk.getByRole("link", { name: /Dr\. Tool/ })).toHaveCount(0);
    await expect(desk.getByText("Dr. Tool")).toBeVisible();
  });

  test("hero no longer shows the stat strip", async ({ page }) => {
    await expect(
      page.getByText("Classical formulations", { exact: true }),
    ).toHaveCount(0);
    await expect(page.getByText("Low MOQ", { exact: true })).toHaveCount(0);
  });

  test("reels section renders reel cards", async ({ page }) => {
    const reels = page.locator("#reels");
    await reels.scrollIntoViewIfNeeded();
    await expect(
      reels.getByRole("heading", { level: 2, name: "Saatvik Reels" }),
    ).toBeVisible();
    expect(await reels.getByRole("list", { name: "Reels" }).locator("li").count()).toBeGreaterThan(0);
  });

  test("video reels play muted once in view and pause when scrolled away", async ({ page }) => {
    const video = page.locator("#reels video").first();
    const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
    expect(await paused()).toBe(true);

    await page.locator("#reels").scrollIntoViewIfNeeded();
    await expect.poll(paused).toBe(false);
    expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(paused).toBe(true);
  });

  // The v2 redesign removed the Offers and Quick actions sections from the
  // homepage, so the tests for them are gone; this checks they stay gone.
  test("offers and quick actions sections are no longer on the homepage", async ({
    page,
  }) => {
    await expect(page.locator("#offers")).toHaveCount(0);
    await expect(page.locator("#quick-actions")).toHaveCount(0);
  });

  test("doesn't scroll sideways", async ({ page }) => {
    expect(await horizontalOverflow(page)).toBe(0);
  });

  test("no console errors or CSP violations", async ({ page }) => {
    const errors = collectErrors(page);
    await page.reload();
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
});
