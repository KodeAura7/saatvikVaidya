import { test, expect } from "@playwright/test";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Patient Orders and Dr. Tool: the UI is in place; their functionality comes later.

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("Patient Orders shows the catalogue shell and filters by search", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/patient-orders");
  await expect(page.getByRole("heading", { level: 1, name: "Patient Orders" })).toBeVisible();
  await expect(page.getByRole("button", { name: "All products" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Care-area tags help you browse")).toBeVisible();
  await expect(page.locator(".po-count")).toContainText("matching pack");
  await page.getByLabel("Search catalogue").fill("zzzz-no-such-pack");
  await page.getByLabel("Search catalogue").press("Enter");
  await expect(page).toHaveURL(/q=zzzz-no-such-pack/);
  await expect(page.getByText("No packs match")).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("Patient Orders passes the accessibility check", async ({ page }) => {
  await page.goto("/patient-orders");
  expect(await axeViolations(page)).toEqual([]);
});

test("Dr. Tool shows plans, preview and modules", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/dr-tool");
  await expect(page.getByRole("heading", { level: 1, name: "Dr. Tool" })).toBeVisible();
  for (const plan of ["Clinic Desk", "Therapy Centre", "Hospital Suite"])
    await expect(page.getByRole("heading", { name: plan, exact: true })).toBeAttached();
  await expect(page.getByRole("heading", { name: "A shift at the clinic" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Explore the desks" })).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("Dr. Tool passes the accessibility check", async ({ page }) => {
  await page.goto("/dr-tool");
  expect(await axeViolations(page)).toEqual([]);
});

test("the Practice desk opens both pages", async ({ page }) => {
  await page.goto("/");
  await page.goto("/patient-orders");
  await expect(page.locator(".sx-worknav .is-selected, .sx-dock .is-selected").first()).toContainText("Patient Orders");
  await page.goto("/dr-tool");
  await expect(page.locator(".sx-worknav .is-selected, .sx-dock .is-selected").first()).toContainText("Dr. Tool");
});
