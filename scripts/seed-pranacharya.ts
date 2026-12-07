// `pnpm db:seed:pranacharya`: loads the Pranacharya range (Top Brands) into
// the catalogue, so it can be managed in /admin/catalogue.
//
// The list (prisma/catalogue/pranacharya-products.json) was taken from
// pranacharya.com in December 2026: 193 products with every pack size and its
// price (Sarvatobhadra Vati is left out: the site has no price for it).
// - MRP is the site's regular price; the professional price is its sale price.
// - Each pack size is its own product; the sizes of a medicine are linked to
//   the first one, so the shop shows one product with a size picker.
// - Stock starts at 0: an admin adds it in /admin/inventory before it sells.
// - GST 5% and HSN 30049011 (Ayurvedic medicines) for every product: check
//   the tea, coffee, protein powder and juices in the admin.
//
// Safe to repeat: a product is only created when its slug is missing, so admin
// edits are kept.
import { existsSync, readFileSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { SAMPLE_GST_RATE, SAMPLE_HSN_CODE } from "../src/server/seed/catalogue";
import { slugify } from "../src/lib/catalogue";
import { seedProductStock } from "../src/server/inventory/seed";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url)
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

const BRAND_KEY = "pranacharya";
const LIST_FILE = "prisma/catalogue/pranacharya-products.json";
/** After the products already in the catalogue. */
const FIRST_SORT_ORDER = 5000;

type ListedProduct = {
  sourceSlug: string;
  name: string;
  sourceCategories: string[];
  formKey: string;
  areaKeys: string[];
  description: string;
  ingredients: string | null;
  dosage: string | null;
  sizes: { packSize: string; mrpPaise: number; salePaise: number }[];
  sourceImages: string[];
};

/** Forms this range needs beyond the ones already seeded. */
const newForms = [
  { key: "syrup", name: "Syrups", glyph: "सि", sortOrder: 110 },
  { key: "capsule", name: "Capsules", glyph: "कै", sortOrder: 120 },
  { key: "juice", name: "Juices & Ark", glyph: "रस", sortOrder: 130 },
  {
    key: "personal-care",
    name: "Face packs & ointments",
    glyph: "ले",
    sortOrder: 140,
  },
  { key: "kits", name: "Kits & combos", glyph: "स", sortOrder: 150 },
] as const;

const BRAND_FALLBACK = {
  key: BRAND_KEY,
  name: "Pranacharya",
  monogram: "P",
  tone: "GREEN",
  eyebrow: "Top brand",
  description:
    "Classical Ayurvedic medicines, syrups and capsules from Pranacharya.",
  linkLabel: "Shop Pranacharya",
} as const;

async function main(): Promise<void> {
  const list = JSON.parse(readFileSync(LIST_FILE, "utf8")) as ListedProduct[];

  for (const form of newForms) {
    await db.category.upsert({
      where: { key: form.key },
      create: { ...form, kind: "FORM" },
      update: {},
    });
  }

  const brand =
    (await db.brand.findUnique({
      where: { key: BRAND_KEY },
      select: { id: true },
    })) ??
    (await db.brand.create({ data: BRAND_FALLBACK, select: { id: true } }));

  const categories = await db.category.findMany({
    select: { id: true, key: true },
  });
  const categoryId = new Map(categories.map((c) => [c.key, c.id]));

  let created = 0;
  let existing = 0;
  let linked = 0;
  for (const [index, product] of list.entries()) {
    const formId = categoryId.get(product.formKey);
    if (formId === undefined)
      throw new Error(`No form "${product.formKey}" for ${product.name}.`);
    const areaIds = product.areaKeys.flatMap((key) => {
      const id = categoryId.get(key);
      return id === undefined ? [] : [{ id }];
    });

    let mainId: number | null = null;
    for (const [sizeIndex, size] of product.sizes.entries()) {
      const slug = slugify(`pranacharya ${product.name} ${size.packSize}`);
      const found = await db.product.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (found) {
        existing += 1;
        mainId ??= found.id;
        continue;
      }
      const row: { id: number; name: string } = await db.product.create({
        data: {
          slug,
          name: product.name,
          brandId: brand.id,
          formId,
          practiceAreas: { connect: areaIds },
          system: "AYURVEDA",
          medicineType: "AYURVEDIC",
          description: product.description,
          ingredients: product.ingredients,
          dosage: product.dosage,
          packSize: size.packSize,
          mrpPaise: size.mrpPaise,
          professionalPricePaise: Math.min(size.salePaise, size.mrpPaise),
          gstRate: SAMPLE_GST_RATE,
          hsnCode: SAMPLE_HSN_CODE,
          active: true,
          isSample: false,
          brandEligible: false,
          sortOrder: FIRST_SORT_ORDER + index * 10 + sizeIndex,
          sizeOfId: mainId,
        },
        select: { id: true, name: true },
      });
      await seedProductStock(db, row, 0);
      created += 1;
      if (mainId === null) mainId = row.id;
      else linked += 1;
    }
  }
  console.info(
    `Pranacharya: ${created} packs created (${linked} as sizes of another pack), ${existing} already there.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
