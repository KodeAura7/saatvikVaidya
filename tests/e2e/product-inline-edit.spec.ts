import { randomInt } from "node:crypto";
import { test, expect } from "@playwright/test";
import { productInline as text } from "../../src/content/product-inline";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { collectErrors, horizontalOverflow } from "./helpers";

// Editing form, category and practice areas in the catalogue table itself.

test("an admin edits cells in the table, sees Save/Cancel, and is asked before leaving", async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  const token = `${Date.now().toString(36)}${randomInt(10_000)}`;
  const db = e2eDb();
  const forms = await db.category.findMany({ where: { kind: "FORM", active: true }, orderBy: { id: "asc" }, take: 2 });
  const area = await db.category.findFirstOrThrow({ where: { kind: "PRACTICE_AREA", active: true } });
  const product = await db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}inline-${token}`,
      name: `E2E Inline ${token}`,
      formId: forms[0].id,
      description: "Made by the inline-edit e2e test.",
      packSize: "60 g",
      mrpPaise: 20_000,
      professionalPricePaise: 15_000,
      gstRate: 5,
      hsnCode: "30049011",
      stockItem: stockCreate("E2E Inline", 2),
    },
    select: { id: true, name: true },
  });

  await signInAs(page, baseURL!, { role: "admin", adminRole: "catalogue" });
  await page.goto(`/admin/catalogue?q=${encodeURIComponent(token)}`);
  await expect(page.getByRole("button", { name: text.save })).toHaveCount(0);

  // Editing a cell shows the bar.
  await page.getByLabel(text.editLabel("Form", product.name)).selectOption(String(forms[1].id));
  await page.getByLabel(text.editLabel("Category", product.name)).selectOption("UNANI");
  await page.getByRole("button", { name: new RegExp(`^${text.editLabel(text.areasLabel, product.name)}`) }).click();
  await page.getByRole("menuitemcheckbox", { name: area.name }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText(text.barStatus(1))).toBeVisible();

  // Cancel puts the saved values back.
  await page.getByRole("button", { name: text.cancel }).click();
  await expect(page.getByText(text.barStatus(1))).toHaveCount(0);
  await expect(page.getByLabel(text.editLabel("Form", product.name))).toHaveValue(String(forms[0].id));

  // Edit again: searching, filtering and opening the product keep the edit, with no dialog.
  await page.getByLabel(text.editLabel("Category", product.name)).selectOption("UNANI");
  await page.getByRole("searchbox").fill("zzz-nothing");
  await expect(page.getByText(text.barStatus(1))).toBeVisible();
  await expect(page.getByRole("dialog", { name: text.leave.title })).toHaveCount(0);
  await page.getByRole("searchbox").fill(token);
  await expect(page.getByLabel(text.editLabel("Category", product.name))).toHaveValue("UNANI");
  await page.getByRole("link", { name: `Edit ${product.name}`, exact: true }).last().click();
  await expect(page).toHaveURL(new RegExp(`/admin/catalogue/${product.id}/edit`));
  await page.goBack();
  await expect(page.getByText(text.barStatus(1))).toBeVisible();
  await expect(page.getByLabel(text.editLabel("Category", product.name))).toHaveValue("UNANI");

  // Only moving to another menu section asks.
  await page.locator('[data-admin-nav] a:not([href^="/admin/catalogue"]):not([href^="/admin/content"])').first().evaluate((link) => (link as HTMLElement).click());
  await expect(page.getByRole("dialog", { name: text.leave.title })).toBeVisible();
  await page.getByRole("button", { name: text.leave.stay }).click();
  await expect(page.getByText(text.barStatus(1))).toBeVisible();

  // Save writes it to the database.
  await page.getByRole("button", { name: text.save }).click();
  await expect(page.getByText(text.saved(1))).toBeVisible();
  await expect.poll(async () => (await db.product.findUniqueOrThrow({ where: { id: product.id } })).system).toBe("UNANI");

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
  await db.product.delete({ where: { id: product.id } }).catch(() => undefined);
});
