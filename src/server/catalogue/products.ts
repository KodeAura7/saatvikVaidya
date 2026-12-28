import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import {
  CATALOGUE_PAGE_SIZE,
  catalogueSorts,
  productSystems,
  productImageSrc,
  productSlugPattern,
  type CatalogueSort,
} from "@/lib/catalogue";
import { packLabel } from "@/lib/brand";
import { buildRail, railFormKeys, readRailForms } from "@/server/catalogue/form-rail";
import { rankByTitle } from "@/lib/search-text";
import { db } from "@/server/db";
import { everyWordMatches, expandSearch } from "@/server/search/expand";
import { sellableByProduct, sellableOf, sweepLapsedHolds } from "@/server/inventory/availability";
import { listedSizeWhere, sizeOptionsFor, type SizeOption } from "./sizes";
import {
  basePriceColumn,
  brandRuleOf,
  priceFor,
  type PricingViewer,
  type ViewerPrice,
} from "@/server/pricing";

// The public catalogue: the listing with filters, search and the product
// page. Only active products are shown. Prices come from priceFor(), and the
// objects returned here hold only the viewer's own price, never the stored
// professional price or bulk tiers, so they're safe to hand to any page or
// client component.

// ─── Filters ────────────────────────────────────────────────────────────────

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);
const keyParam = z
  .preprocess(first, z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,64}$/).optional())
  .catch(undefined);

/**
 * Filters from the URL. Anything invalid is dropped rather than failing, so
 * an old or mistyped link still shows products.
 */
export const catalogueFiltersSchema = z.object({
  q: z
    .preprocess(first, z.string().trim().max(100).optional())
    .transform((value) => value || undefined)
    .catch(undefined),
  form: keyParam,
  area: keyParam,
  brand: keyParam,
  pack: z
    .preprocess(first, z.string().trim().max(40).optional())
    .transform((value) => value || undefined)
    .catch(undefined),
  system: z.preprocess(first, z.enum(productSystems).optional()).catch(undefined),
  sort: z.preprocess(first, z.enum(catalogueSorts)).catch("featured"),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000)).catch(1),
});

export type CatalogueFilters = z.infer<typeof catalogueFiltersSchema>;

// ─── Types returned to pages ────────────────────────────────────────────────

export type ProductImageView = { src: string; alt: string };

/** What the listing shows for the viewer: no stored prices besides MRP. */
export type ProductCard = {
  id: number;
  slug: string;
  name: string;
  brandName: string | null;
  formName: string;
  glyph: string | null;
  packSize: string;
  isSample: boolean;
  /** Announced, not on sale: no price, no buying. */
  comingSoon: boolean;
  inStock: boolean;
  moq: number;
  image: ProductImageView | null;
  price: Pick<ViewerPrice, "unitPaise" | "mrpPaise" | "tier" | "discountPercent">;
  /** Signed-out visitor: discount percentages are hidden. */
  guest: boolean;
  /** All active sizes of this product (this one included); empty for one size. */
  sizes: SizeOption[];
};

export type FacetOption = { key: string; name: string; icon?: string | null };

export type CatalogueFacets = {
  forms: FacetOption[];
  areas: FacetOption[];
  brands: FacetOption[];
  /** The Top Brands rail: broad form groups (Tablets & capsules...) with counts. */
  formGroups: (FacetOption & { count: number })[];
  /** The care-area select, named as in v10; only areas that have products. */
  careAreas: FacetOption[];
  /** Pack chips (v10 labels such as "60 tablets", "1 L"), most common first. */
  packs: string[];
};

export type CatalogueListing = {
  /** The filters in use, with unknown keys dropped. */
  filters: CatalogueFilters;
  products: ProductCard[];
  total: number;
  page: number;
  pageCount: number;
  facets: CatalogueFacets;
};

export type StockStatus = { kind: "in" } | { kind: "low"; left: number } | { kind: "out" };

export type ProductPage = {
  /** For "Add to cart". */
  id: number;
  slug: string;
  name: string;
  brand: FacetOption | null;
  form: FacetOption & { glyph: string | null };
  practiceAreas: FacetOption[];
  description: string;
  ingredients: string | null;
  dosage: string | null;
  /** Extra sections set in the admin, in order, after the three above. */
  sections: { id: number; label: string; body: string }[];
  packSize: string;
  gstRate: number;
  hsnCode: string;
  moq: number;
  stock: StockStatus;
  isSample: boolean;
  comingSoon: boolean;
  images: ProductImageView[];
  /** The viewer's price; bulkTiers is empty unless they get bulk prices. */
  price: ViewerPrice;
  viewer: PricingViewer["kind"];
  /** All active sizes of this product (this one included); empty for one size. */
  sizes: SizeOption[];
};

/** Products the shop shows: active Top Brands items, never Build Your Brand ones. */
const shopVisible = { active: true, brandEligible: false } satisfies Prisma.ProductWhereInput;

// ─── Reading ────────────────────────────────────────────────────────────────

const byOrder = [{ sortOrder: "asc" as const }, { id: "asc" as const }];

/** Active forms, practice areas and brands, for the filter choices. */
export async function readFacets(): Promise<Pick<CatalogueFacets, "forms" | "areas" | "brands">> {
  const [categories, brands] = await Promise.all([
    db.category.findMany({
      where: { active: true },
      orderBy: byOrder,
      select: { key: true, name: true, kind: true },
    }),
    db.brand.findMany({
      where: { active: true },
      orderBy: byOrder,
      select: { key: true, name: true },
    }),
  ]);
  const option = (c: { key: string; name: string }) => ({ key: c.key, name: c.name });
  return {
    forms: categories.filter((c) => c.kind === "FORM").map(option),
    areas: categories.filter((c) => c.kind === "PRACTICE_AREA").map(option),
    brands: brands.map(option),
  };
}

/** Up to five words; every word must match the name, brand, form, area or ingredients. */
export function searchWhere(q: string | undefined): Prisma.ProductWhereInput {
  const words = (q ?? "").split(/\s+/).filter(Boolean).slice(0, 5);
  if (words.length === 0) return {};
  return {
    AND: words.map((word) => ({
      OR: [
        { name: { contains: word } },
        { brand: { is: { name: { contains: word } } } },
        { form: { is: { name: { contains: word } } } },
        { practiceAreas: { some: { name: { contains: word } } } },
        { ingredients: { contains: word } },
      ],
    })),
  };
}

/** Like `searchWhere`, for words already expanded to their spellings (Hindi, English, Sanskrit, Hinglish). */
export function searchGroupsWhere(groups: string[][]): Prisma.ProductWhereInput {
  if (groups.length === 0) return {};
  return {
    AND: everyWordMatches<Prisma.ProductWhereInput>(groups, (word) => [
      { name: { contains: word } },
      { brand: { is: { name: { contains: word } } } },
      { form: { is: { name: { contains: word } } } },
      { practiceAreas: { some: { name: { contains: word } } } },
      { ingredients: { contains: word } },
    ]),
  };
}

function orderFor(
  sort: CatalogueSort,
  viewer: PricingViewer,
): Prisma.ProductOrderByWithRelationInput[] {
  const byPrice = (direction: "asc" | "desc"): Prisma.ProductOrderByWithRelationInput[] => [
    basePriceColumn(viewer) === "mrpPaise"
      ? { mrpPaise: direction }
      : { professionalPricePaise: direction },
    { id: "asc" },
  ];
  switch (sort) {
    case "price-asc":
      return byPrice("asc");
    case "price-desc":
      return byPrice("desc");
    case "name":
      return [{ name: "asc" }, { id: "asc" }];
    case "newest":
      return [{ createdAt: "desc" }, { id: "desc" }];
    case "featured":
      return [{ featured: "desc" }, { sortOrder: "asc" }, { id: "asc" }];
  }
}

/**
 * One page of cards ordered by the professional's real base price. A brand
 * rule makes that price depend on the brand, which no stored column holds, so
 * the matching products are ordered here (the catalogue is small).
 */
async function pageByViewerPrice(
  where: Prisma.ProductWhereInput,
  sort: "price-asc" | "price-desc",
  viewer: PricingViewer,
  skip: number,
  take: number,
): Promise<CardRow[]> {
  const all = await db.product.findMany({
    where,
    select: {
      id: true,
      mrpPaise: true,
      professionalPricePaise: true,
      bulkTiers: { select: { minQuantity: true, pricePaise: true } },
      brand: {
        select: { proDiscountPercent: true, proDiscountAbovePercent: true, proDiscountThresholdPaise: true },
      },
    },
  });
  const sign = sort === "price-asc" ? 1 : -1;
  const ids = all
    .map((row) => ({ id: row.id, unit: priceFor({ ...row, brandRule: brandRuleOf(row.brand) }, viewer, 1).unitPaise }))
    .sort((a, b) => sign * (a.unit - b.unit) || a.id - b.id)
    .slice(skip, skip + take)
    .map((row) => row.id);
  const rows = await db.product.findMany({ where: { id: { in: ids } }, select: cardSelect });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

const cardSelect = {
  id: true,
  slug: true,
  name: true,
  packSize: true,
  isSample: true,
  comingSoon: true,
  moq: true,
  mrpPaise: true,
  professionalPricePaise: true,
  bulkTiers: { select: { minQuantity: true, pricePaise: true } },
  brand: {
    select: {
      name: true,
      proDiscountPercent: true,
      proDiscountAbovePercent: true,
      proDiscountThresholdPaise: true,
    },
  },
  form: { select: { name: true, glyph: true } },
  images: {
    where: { shopUse: { not: null } },
    orderBy: [{ shopUse: "desc" }, ...byOrder],
    take: 1,
    select: { id: true, alt: true },
  },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

function toCard(
  row: CardRow,
  stock: number,
  viewer: PricingViewer,
  discountPercent = 0,
  sizes: SizeOption[] = [],
): ProductCard {
  const { unitPaise, mrpPaise, tier } = priceFor({ ...row, brandRule: brandRuleOf(row.brand) }, viewer, 1, discountPercent);
  const image = row.images[0];
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brandName: row.brand?.name ?? null,
    formName: row.form.name,
    glyph: row.form.glyph,
    packSize: row.packSize,
    isSample: row.isSample,
    comingSoon: row.comingSoon,
    inStock: stock >= Math.max(1, row.moq),
    moq: row.moq,
    image: image ? { src: productImageSrc(image.id), alt: image.alt } : null,
    price: { unitPaise, mrpPaise, tier, discountPercent },
    guest: viewer.kind === "guest",
    sizes,
  };
}

/**
 * One page of active products for the viewer. Filter keys that don't match
 * an active form, practice area or brand are dropped. A page past the end
 * shows the last page.
 */
export async function listCatalogue(
  input: CatalogueFilters,
  viewer: PricingViewer,
  /** Site-wide discount percent (setting "pricing.discount"). */
  discountPercent = 0,
  /** Show every page up to the current one, for a "Show more products" button. */
  cumulative = false,
): Promise<CatalogueListing> {
  const base = await readFacets();
  const known = (options: FacetOption[], key: string | undefined) =>
    key && options.some((option) => option.key === key) ? key : undefined;

  // The rail, care areas and pack chips are counted over the chosen brand and system.
  const scope: Prisma.ProductWhereInput = {
    ...shopVisible,
    ...(input.brand && { brand: { is: { key: input.brand } } }),
    ...(input.system && { system: input.system }),
    ...listedSizeWhere(shopVisible),
  };
  const packRows = await db.product.findMany({
    where: {
      ...shopVisible,
      ...(input.brand && { brand: { is: { key: input.brand } } }),
      ...(input.system && { system: input.system }),
    },
    select: { packSize: true },
  });
  const scoped = await db.product.findMany({
    where: scope,
    select: {
      packSize: true,
      form: { select: { key: true } },
      practiceAreas: { where: { active: true }, select: { key: true } },
    },
  });
  const railForms = await readRailForms("topBrands");
  const formGroups = buildRail(railForms, scoped.map((row) => ({ formKey: row.form.key })));
  // The care-area choices are the active practice areas the admin lists on Top Brands (Categories: "Show on Top Brands").
  const listed = new Set(
    (
      await db.category.findMany({
        where: { kind: "PRACTICE_AREA", active: true, showInTopBrands: true },
        select: { key: true },
      })
    ).map((row) => row.key),
  );
  const careAreas = base.areas.filter((area) => listed.has(area.key));
  const packCounts = new Map<string, number>();
  for (const row of packRows) {
    const label = packLabel(row.packSize);
    packCounts.set(label, (packCounts.get(label) ?? 0) + 1);
  }
  const packs = [...packCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([pack]) => pack);
  const facets: CatalogueFacets = { ...base, areas: careAreas, formGroups, careAreas, packs };

  // `form` is a rail row key (a group, or a form the admin added) or (older links) one form category key.
  const railKeys = railFormKeys(formGroups, railForms, input.form);
  const filters: CatalogueFilters = {
    ...input,
    form: railKeys ? input.form : known(facets.forms, input.form),
    // A care area with no products in the chosen brand/system is dropped, so the list shows all care areas.
    area: known(facets.careAreas, input.area),
    brand: known(facets.brands, input.brand),
    pack: input.pack && packs.includes(input.pack) ? input.pack : undefined,
  };
  const rawPacks = filters.pack
    ? [...new Set(packRows.map((row) => row.packSize))].filter((raw) => packLabel(raw) === filters.pack)
    : [];

  const terms = filters.q ? await expandSearch(filters.q) : null;
  const where: Prisma.ProductWhereInput = {
    ...shopVisible,
    ...(filters.form &&
      (railKeys
        ? { form: { is: { key: { in: railKeys } } } }
        : { form: { is: { key: filters.form } } })),
    ...(filters.brand && { brand: { is: { key: filters.brand } } }),
    ...(filters.system && { system: filters.system }),
    ...(filters.area && { practiceAreas: { some: { key: filters.area } } }),
    ...(filters.pack && { packSize: { in: rawPacks } }),
    ...searchGroupsWhere(terms?.words ?? []),
    // One card per product: other sizes are picked on its page. A pack filter
    // looks at every size, so the card shown is the size that matches.
    ...(!filters.pack && listedSizeWhere(shopVisible)),
  };

  const total = await db.product.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / CATALOGUE_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const skip = cumulative ? 0 : (page - 1) * CATALOGUE_PAGE_SIZE;
  const take = cumulative ? page * CATALOGUE_PAGE_SIZE : CATALOGUE_PAGE_SIZE;
  const rows =
    viewer.professional && (filters.sort === "price-asc" || filters.sort === "price-desc")
      ? await pageByViewerPrice(where, filters.sort, viewer, skip, take)
      : terms && terms.phrases.length > 0 && filters.sort === "featured" && skip + take <= RELEVANCE_POOL
        ? await rankedByName(where, terms.phrases, skip, take, viewer)
        : await db.product.findMany({
          where,
          // Products with photos first only in the default (featured) view. A sort
          // the shopper chose (A to Z, price, newest) is applied to the whole list.
          orderBy:
            filters.sort === "featured"
              ? [{ images: { _count: "desc" } }, ...orderFor(filters.sort, viewer)]
              : orderFor(filters.sort, viewer),
          skip,
          take,
          select: cardSelect,
        });

  await sweepLapsedHolds();
  const ids = rows.map((row) => row.id);
  const [sellable, sizes] = await Promise.all([
    sellableByProduct(ids),
    sizeOptionsFor(ids, shopVisible),
  ]);
  return {
    filters: { ...filters, page },
    products: rows.map((row) =>
      toCard(row, sellable.get(row.id) ?? 0, viewer, discountPercent, sizes.get(row.id)),
    ),
    total,
    page,
    pageCount,
    facets,
  };
}

/** With words typed and the default sort, this many matches are ordered by how well the name matches. */
const RELEVANCE_POOL = 300;

/** A page of matches with exact names first, then names that start with the words, then the rest. */
async function rankedByName(
  where: Prisma.ProductWhereInput,
  phrases: string[],
  skip: number,
  take: number,
  viewer: PricingViewer,
) {
  const pool = await db.product.findMany({
    where,
    orderBy: [{ images: { _count: "desc" } }, ...orderFor("featured", viewer)],
    take: RELEVANCE_POOL,
    select: { id: true, name: true },
  });
  const ids = rankByTitle(pool, (row) => row.name, phrases, pool.length)
    .slice(skip, skip + take)
    .map((row) => row.id);
  const rows = await db.product.findMany({ where: { id: { in: ids } }, select: cardSelect });
  return ids.flatMap((id) => rows.filter((row) => row.id === id));
}

/** Low-stock warning from this many units down. */
const LOW_STOCK = 10;

function stockStatus(stock: number, moq: number): StockStatus {
  if (stock < Math.max(1, moq)) return { kind: "out" };
  if (stock <= LOW_STOCK) return { kind: "low", left: stock };
  return { kind: "in" };
}

/** An active product for the viewer, or null (unknown, hidden or bad slug). */
export async function readProductPage(
  slug: string,
  viewer: PricingViewer,
  /** Site-wide discount percent (setting "pricing.discount"). */
  discountPercent = 0,
): Promise<ProductPage | null> {
  if (slug.length > 120 || !productSlugPattern.test(slug)) return null;
  const row = await db.product.findFirst({
    where: { slug, ...shopVisible },
    include: {
      brand: {
        select: {
          key: true,
          name: true,
          proDiscountPercent: true,
          proDiscountAbovePercent: true,
          proDiscountThresholdPaise: true,
        },
      },
      form: { select: { key: true, name: true, glyph: true } },
      practiceAreas: {
        where: { active: true },
        orderBy: byOrder,
        select: { key: true, name: true },
      },
      // The photos the admin marked for the shop ("main" first, then "gallery").
      images: {
        where: { shopUse: { not: null } },
        orderBy: [{ shopUse: "desc" }, ...byOrder],
        select: { id: true, alt: true },
      },
      bulkTiers: { select: { minQuantity: true, pricePaise: true } },
      sections: { orderBy: byOrder, select: { id: true, label: true, body: true } },
    },
  });
  if (!row) return null;
  await sweepLapsedHolds();
  const [stock, sizes] = await Promise.all([
    sellableOf(row.id),
    sizeOptionsFor([row.id], shopVisible),
  ]);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand && { key: row.brand.key, name: row.brand.name },
    form: row.form,
    practiceAreas: row.practiceAreas,
    description: row.description,
    ingredients: row.ingredients,
    dosage: row.dosage,
    sections: row.sections,
    packSize: row.packSize,
    gstRate: row.gstRate,
    hsnCode: row.hsnCode,
    moq: row.moq,
    stock: stockStatus(stock, row.moq),
    isSample: row.isSample,
    comingSoon: row.comingSoon,
    images: row.images.map((image) => ({
      src: productImageSrc(image.id),
      alt: image.alt,
    })),
    price: priceFor({ ...row, brandRule: brandRuleOf(row.brand) }, viewer, 1, discountPercent),
    viewer: viewer.kind,
    sizes: sizes.get(row.id) ?? [],
  };
}

/** Name and description for the product page's metadata (active only). */
export async function readProductMeta(slug: string) {
  if (slug.length > 120 || !productSlugPattern.test(slug)) return null;
  return db.product.findFirst({
    where: { slug, ...shopVisible },
    select: { name: true, description: true },
  });
}

/**
 * An image the viewer may load: any image of an active product, and for
 * admins also images of hidden products (for the admin preview).
 */
export async function findServableProductImage(id: number, isAdmin: boolean) {
  const image = await db.productImage.findUnique({
    where: { id },
    select: {
      fileKey: true,
      contentType: true,
      product: { select: { active: true } },
    },
  });
  if (!image || (!image.product.active && !isAdmin)) return null;
  return { fileKey: image.fileKey, contentType: image.contentType, public: image.product.active };
}
