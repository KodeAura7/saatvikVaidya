import { randomInt } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { admin as copy } from "../../src/content/admin";
import { catalogue } from "../../src/content/catalogue";
import { stockCreate } from "../setup/stock-create";
import { E2E_CONTENT_PREFIX, e2eDb, signInAs } from "./auth-helpers";
import { horizontalOverflow } from "./helpers";

// The Top Brands professional discount rule in the admin brand form: edit the
// rates and threshold, see the price an approved professional pays on the
// product page change. Uses its own e2e brand and product so the real brands'
// rules are never touched; both are removed afterwards.

const text = copy.brands.form.discount;
const main = (page: Page) => page.locator("#admin-main");
const token = () => `${Date.now().toString(36)}${randomInt(1000)}`;

test("an admin edits a brand's professional discount and the price follows", async ({ page, browser, baseURL }) => {
  const db = e2eDb();
  const id = token();
  const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", active: true } });
  const brand = await db.brand.create({
    data: {
      key: `${E2E_CONTENT_PREFIX}rule-${id}`,
      name: `E2E Rule Brand ${id}`,
      monogram: "ER",
      tone: "TEAL",
      eyebrow: "TEST",
      description: "Made by a test.",
      linkLabel: "View",
      active: true,
      proDiscountPercent: 35,
      proDiscountAbovePercent: 40,
      proDiscountThresholdPaise: 1_000_000,
    },
  });
  const product = await db.product.create({
    data: {
      slug: `${E2E_CONTENT_PREFIX}rule-${id}`,
      name: `E2E Rule Vati ${id}`,
      brandId: brand.id,
      formId: form.id,
      description: "A product made by the brand discount e2e test.",
      packSize: "60 tablets",
      mrpPaise: 32_000,
      professionalPricePaise: 24_000,
      gstRate: 5,
      hsnCode: "30049011",
      moq: 1,
      stockItem: stockCreate(`E2E Rule Vati ${id}`, 20),
    },
  });

  try {
    await signInAs(page, baseURL!, { role: "admin" });
    const context = await browser.newContext({
      baseURL,
      viewport: page.viewportSize(),
      isMobile: test.info().project.use.isMobile,
      hasTouch: test.info().project.use.hasTouch,
    });
    const viewer = await context.newPage();
    await signInAs(viewer, baseURL!, { role: "user", userType: "doctor", verificationStatus: "approved" });
    const priceBox = viewer.getByRole("region", { name: catalogue.product.price.label });
    const expectPrice = async (price: string) => {
      await viewer.goto(`/products/${product.slug}`);
      await expect(priceBox).toContainText(price);
    };
    const save = async () => {
      await main(page).getByRole("button", { name: copy.common.save }).click();
      await expect(page.getByRole("status").filter({ hasText: copy.common.notices.saved }).first()).toBeVisible();
    };
    const edit = async () => {
      await page.goto(`/admin/content/brands/${brand.id}/edit`);
      return main(page);
    };

    // The seeded rule shows in rupees, with its example.
    await expectPrice("₹208"); // 35% of Rs 320
    let form1 = await edit();
    await expect(form1.getByLabel(text.percent)).toHaveValue("35");
    await expect(form1.getByLabel(text.abovePercent)).toHaveValue("40");
    await expect(form1.getByLabel(text.thresholdRupees)).toHaveValue("10000");
    await expect(page.getByTestId("brand-rule-example")).toContainText("₹10,000 → 35%; ₹10,001 → 40%");
    expect(await horizontalOverflow(page)).toBe(0);
    await page.screenshot({ path: `/tmp/brand-rule-${test.info().project.name}.png`, fullPage: true });

    // A threshold under the product's MRP: the second rate applies.
    await form1.getByLabel(text.percent).fill("10");
    await form1.getByLabel(text.abovePercent).fill("50");
    await form1.getByLabel(text.thresholdRupees).fill("300");
    await expect(page.getByTestId("brand-rule-example")).toContainText("₹300 → 10%; ₹301 → 50%");
    await save();
    await expectPrice("₹160");

    // Inclusive boundary: at exactly the threshold the first rate applies.
    form1 = await edit();
    await form1.getByLabel(text.thresholdRupees).fill("320");
    await save();
    await expectPrice("₹288");

    // A bad value is refused with a message and nothing is saved.
    form1 = await edit();
    await form1.getByLabel(text.percent).fill("120");
    await form1.getByRole("button", { name: copy.common.save }).click();
    await expect(form1.getByText(text.errors.percent)).toBeVisible();
    await expectPrice("₹288");

    // A lower second rate is allowed, with a warning.
    form1 = await edit();
    await form1.getByLabel(text.percent).fill("40");
    await form1.getByLabel(text.abovePercent).fill("30");
    await expect(form1.getByText(text.warnStepsDown)).toBeVisible();

    // No brand rule: the product's own professional price applies.
    for (const label of [text.percent, text.abovePercent, text.thresholdRupees]) await form1.getByLabel(label).fill("");
    await expect(page.getByTestId("brand-rule-example")).toContainText(text.noRule);
    await save();
    await expectPrice("₹240");

    // The change was logged with before and after.
    const log = await db.adminLog.findFirst({
      where: { action: "brand.update", resourceId: String(brand.id) },
      orderBy: { id: "desc" },
    });
    expect(log?.changes).toMatchObject({ proDiscountPercent: { from: 10, to: null } });
    await context.close();
  } finally {
    await db.product.deleteMany({ where: { id: product.id } });
    await db.adminLog.deleteMany({ where: { resource: "brand", resourceId: String(brand.id) } });
    await db.brand.deleteMany({ where: { id: brand.id } });
  }
});
