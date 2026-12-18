import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import {
  listBrandProducts,
  findBrandProductBySlug,
} from "@/server/brand/drafts";
import {
  catalogueFiltersSchema,
  listCatalogue,
  readProductPage,
} from "@/server/catalogue/products";
import { guestViewer } from "@/server/pricing";
import { clearContentTables } from "../../../tests/setup/content-db";
import {
  addProductSize,
  linkProductSize,
  makeMainSize,
  parseAddSizeForm,
  parseNewProductSizes,
  readAdminSizes,
  unlinkProductSize,
} from "./product-sizes";

// Product sizes: one medicine in several packs, each its own product linked
// to a main one. The admin adds, links, unlinks and picks the main size; the
// shop and Build Your Brand list one card per group with a size picker.

const adminId = "sizes-admin";
let main: { id: number; slug: string; name: string };

beforeEach(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  const customer = await db.userType.findUniqueOrThrow({
    where: { key: "customer" },
  });
  await db.user.create({
    data: {
      id: adminId,
      name: "Sizes Admin",
      email: "sizes-admin@example.test",
      role: "admin",
      userTypeId: customer.id,
      termsAcceptedAt: new Date(),
    },
  });
  // A brand-eligible sample product stands in for Chyawanprash - Regular 1 kg.
  main = await db.product.findUniqueOrThrow({
    where: { slug: "chyawanprash" },
    select: { id: true, slug: true, name: true },
  });
  await db.product.update({
    where: { id: main.id },
    data: {
      brandEligible: true,
      brandMinQty: 15,
      brandUnitPricePaise: 28_800,
      brandUnitLabel: "jars",
    },
  });
});

afterAll(async () => {
  await db.$disconnect();
});

const halfKilo = {
  packSize: "250 g",
  mrpPaise: 25_500,
  professionalPricePaise: 15_300,
  brand: { unitPricePaise: 15_300, minQty: 24 },
};

/** The shop lists Top Brands items only, so these sizes leave Build Your Brand first. */
async function moveToShop() {
  await db.product.updateMany({
    where: { OR: [{ id: main.id }, { sizeOfId: main.id }] },
    data: { brandEligible: false },
  });
}

async function addHalf() {
  const result = await addProductSize(main.id, halfKilo, adminId);
  if (!result?.ok) throw new Error(JSON.stringify(result));
  return result.id;
}

describe("parseAddSizeForm", () => {
  const values = {
    packSize: " 500 gm ",
    mrp: "255",
    professional: "153",
    brandPrice: "153",
    brandMinQty: "24",
  };

  it("reads the pack, prices in paise and the brand terms", () => {
    expect(parseAddSizeForm(values, true)).toEqual({
      ok: true,
      data: {
        packSize: "500 gm",
        mrpPaise: 25_500,
        professionalPricePaise: 15_300,
        brand: { unitPricePaise: 15_300, minQty: 24 },
      },
    });
  });

  it("asks for brand terms only when the product is open for branding", () => {
    const plain = {
      packSize: values.packSize,
      mrp: values.mrp,
      professional: values.professional,
    };
    expect(parseAddSizeForm(plain, false)).toMatchObject({
      ok: true,
      data: { brand: null },
    });
    const result = parseAddSizeForm(plain, true);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(Object.keys(result.fieldErrors).sort()).toEqual([
        "brandMinQty",
        "brandPrice",
      ]);
  });

  it("refuses a blank pack, a zero MRP and a professional price above the MRP", () => {
    const result = parseAddSizeForm(
      { ...values, packSize: " ", mrp: "0", professional: "300" },
      false,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors).toHaveProperty("packSize");
    const above = parseAddSizeForm({ ...values, professional: "300" }, false);
    expect(above.ok).toBe(false);
    if (!above.ok) expect(above.fieldErrors).toHaveProperty("professional");
  });
});

describe("parseNewProductSizes", () => {
  it("skips empty rows and reads the rest in order", () => {
    const result = parseNewProductSizes(
      {
        packSize: "1 kg",
        "sizes.3.packSize": "250 gm",
        "sizes.3.mrp": "150",
        "sizes.3.professional": "120",
        "sizes.0.packSize": "500 gm",
        "sizes.0.mrp": "250",
        "sizes.0.professional": "200",
        "sizes.1.packSize": " ",
        "sizes.1.mrp": "",
      },
      "1 kg",
      false,
    );
    expect(result).toEqual({
      ok: true,
      data: [
        {
          packSize: "500 gm",
          mrpPaise: 25_000,
          professionalPricePaise: 20_000,
          brand: null,
        },
        {
          packSize: "250 gm",
          mrpPaise: 15_000,
          professionalPricePaise: 12_000,
          brand: null,
        },
      ],
    });
  });

  it("returns errors under each row's field names", () => {
    const result = parseNewProductSizes(
      {
        "sizes.2.packSize": "500 gm",
        "sizes.2.mrp": "100",
        "sizes.2.professional": "300",
      },
      "1 kg",
      false,
    );
    expect(result).toEqual({
      ok: false,
      fieldErrors: { "sizes.2.professional": expect.any(String) },
    });
  });

  it("refuses a pack that repeats the main pack or another row", () => {
    const row = (pack: string) => ({
      packSize: pack,
      mrp: "100",
      professional: "90",
    });
    const values: Record<string, string> = {};
    for (const [index, fields] of [
      row("1 KG"),
      row("500 gm"),
      row("500gm"),
    ].entries()) {
      for (const [key, value] of Object.entries(fields))
        values[`sizes.${index}.${key}`] = value;
    }
    const result = parseNewProductSizes(values, "1 kg", false);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual([
      "sizes.0.packSize",
      "sizes.2.packSize",
    ]);
  });

  it("needs brand terms when the product is open for branded orders", () => {
    const values = {
      "sizes.0.packSize": "500 gm",
      "sizes.0.mrp": "250",
      "sizes.0.professional": "200",
    };
    const missing = parseNewProductSizes(values, "1 kg", true);
    expect(missing.ok).toBe(false);
    if (!missing.ok)
      expect(Object.keys(missing.fieldErrors).sort()).toEqual([
        "sizes.0.brandMinQty",
        "sizes.0.brandPrice",
      ]);
    const complete = parseNewProductSizes(
      { ...values, "sizes.0.brandPrice": "90", "sizes.0.brandMinQty": "4" },
      "1 kg",
      true,
    );
    expect(complete).toMatchObject({
      ok: true,
      data: [{ brand: { unitPricePaise: 9_000, minQty: 4 } }],
    });
  });
});

describe("addProductSize", () => {
  it("copies the main product with the new pack and prices, and gives it a stock item", async () => {
    const id = await addHalf();
    const size = await db.product.findUniqueOrThrow({
      where: { id },
      include: { practiceAreas: true, stockItem: true },
    });
    const source = await db.product.findUniqueOrThrow({
      where: { id: main.id },
      include: { practiceAreas: true },
    });
    expect(size).toMatchObject({
      name: source.name,
      slug: `${main.slug}-250-g`,
      formId: source.formId,
      description: source.description,
      packSize: "250 g",
      mrpPaise: 25_500,
      professionalPricePaise: 15_300,
      brandEligible: true,
      brandMinQty: 24,
      brandUnitPricePaise: 15_300,
      brandUnitLabel: "jars",
      sizeOfId: main.id,
    });
    expect(size.practiceAreas.map((a) => a.id).sort()).toEqual(
      source.practiceAreas.map((a) => a.id).sort(),
    );
    expect(size.stockItem).toMatchObject({ kind: "finished", onHand: 0 });
    expect(
      await db.adminLog.count({
        where: { action: "product.size.add", resourceId: String(id) },
      }),
    ).toBe(1);
  });

  it("refuses a pack the group already has, and adds from any size to the main group", async () => {
    const id = await addHalf();
    const again = await addProductSize(
      id,
      { ...halfKilo, packSize: "250G" },
      adminId,
    );
    expect(again).toMatchObject({
      ok: false,
      fieldErrors: { packSize: expect.any(String) },
    });
    const third = await addProductSize(
      id,
      { ...halfKilo, packSize: "1 kg", mrpPaise: 48_000 },
      adminId,
    );
    expect(third?.ok).toBe(true);
    const sizes = await readAdminSizes(main.id);
    expect(sizes?.sizes.map((s) => [s.packSize, s.main])).toEqual([
      ["250 g", false],
      ["500 g", true],
      ["1 kg", false],
    ]);
  });
});

describe("link, unlink and main", () => {
  it("links a product of its own, and refuses one already in a group", async () => {
    const half = await addHalf();
    // Vasavaleha is 250 g, a pack the group already has.
    const clash = await db.product.findUniqueOrThrow({
      where: { slug: "vasavaleha" },
      select: { id: true },
    });
    expect(await linkProductSize(main.id, clash.id, adminId)).toMatchObject({
      ok: false,
      fieldErrors: { sizeId: expect.any(String) },
    });
    const other = await db.product.findUniqueOrThrow({
      where: { slug: "mahanarayan-taila" },
      select: { id: true },
    });
    expect(await linkProductSize(main.id, other.id, adminId)).toMatchObject({
      ok: true,
    });
    expect(
      (await db.product.findUniqueOrThrow({ where: { id: other.id } }))
        .sizeOfId,
    ).toBe(main.id);
    // A size of a group, or the group's main product, can't be linked again.
    expect(await linkProductSize(other.id, half, adminId)).toMatchObject({
      ok: false,
    });
    expect(await linkProductSize(half, main.id, adminId)).toMatchObject({
      ok: false,
    });
    expect(
      (await readAdminSizes(main.id))?.linkable.map((p) => p.id),
    ).not.toContain(other.id);
  });

  it("makes another size the main one, and unlinking the main passes it on", async () => {
    const half = await addHalf();
    const kilo = (await addProductSize(
      main.id,
      { ...halfKilo, packSize: "1 kg", mrpPaise: 48_000 },
      adminId,
    ))!;
    if (!kilo.ok) throw new Error("not added");
    expect(await makeMainSize(half, adminId)).toMatchObject({ ok: true });
    const after = await db.product.findMany({
      where: { id: { in: [main.id, half, kilo.id] } },
      select: { id: true, sizeOfId: true },
    });
    expect(Object.fromEntries(after.map((p) => [p.id, p.sizeOfId]))).toEqual({
      [main.id]: half,
      [half]: null,
      [kilo.id]: half,
    });
    // Unlinking the main size: the next by MRP (the 500 g) becomes the main.
    expect(await unlinkProductSize(half, adminId)).toMatchObject({ ok: true });
    const rest = await db.product.findMany({
      where: { id: { in: [main.id, half, kilo.id] } },
      select: { id: true, sizeOfId: true },
    });
    expect(Object.fromEntries(rest.map((p) => [p.id, p.sizeOfId]))).toEqual({
      [main.id]: null,
      [half]: null,
      [kilo.id]: main.id,
    });
  });
});

describe("the site", () => {
  it("lists one shop card per medicine, with its sizes, and a size picker on each size's page", async () => {
    const half = await addHalf();
    await moveToShop();
    const listing = await listCatalogue(
      catalogueFiltersSchema.parse({ q: main.name }),
      guestViewer,
    );
    const cards = listing.products.filter((p) => p.name === main.name);
    expect(cards.map((c) => c.id)).toEqual([main.id]);
    expect(cards[0]!.sizes.map((s) => s.packSize)).toEqual(["250 g", "500 g"]);
    const sizePage = await readProductPage(`${main.slug}-250-g`, guestViewer);
    expect(sizePage?.id).toBe(half);
    expect(sizePage?.sizes.map((s) => s.slug)).toEqual([
      `${main.slug}-250-g`,
      main.slug,
    ]);
  });

  it("shows a size on its own when its main product is hidden", async () => {
    const half = await addHalf();
    await moveToShop();
    await db.product.update({
      where: { id: main.id },
      data: { active: false },
    });
    const listing = await listCatalogue(
      catalogueFiltersSchema.parse({ q: main.name }),
      guestViewer,
    );
    expect(
      listing.products
        .filter((p) => p.name === main.name)
        .map((p) => [p.id, p.sizes]),
    ).toEqual([[half, []]]);
  });

  it("lists one Build Your Brand card per medicine, with each size's own terms on its page", async () => {
    const half = await addHalf();
    const listing = await listBrandProducts({ q: main.name });
    const cards = listing.products.filter((p) => p.name === main.name);
    expect(cards.map((c) => c.id)).toEqual([main.id]);
    expect(cards[0]!.sizes.map((s) => s.id)).toEqual([half, main.id]);
    const page = await findBrandProductBySlug(`${main.slug}-250-g`);
    expect(page?.terms).toMatchObject({ minQty: 24, unitPricePaise: 15_300 });
    expect(page?.sizes).toHaveLength(2);
  });
});
