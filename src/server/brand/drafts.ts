import "server-only";
import { z } from "zod";
import { brand as copy } from "@/content/brand";
import type { Prisma } from "@/generated/prisma/client";
import {
  brandSorts,
  type BrandSort,
  brandTermsOf,
  type BatchStep,
  type BrandTerms,
} from "@/lib/brand";
import { packLabel } from "@/lib/brand";
import { buildRail, railFormKeys, readRailForms } from "@/server/catalogue/form-rail";
import { packMrpProblem, toBrandVariants, type BrandVariant } from "@/lib/brand-theme";
import type { LabelProblem, LabelValues } from "@/lib/label";
import { CATALOGUE_PAGE_SIZE, medicineTypes, productImageSrc, productSystems } from "@/lib/catalogue";
import { searchWhere } from "@/server/catalogue/products";
import { listedSizeWhere, sizeOptionsFor, type SizeOption } from "@/server/catalogue/sizes";
import { getSetting } from "@/server/content/settings";
import { db } from "@/server/db";
import { makeableByProduct } from "@/server/inventory/availability";
import { saveLabelDetails } from "./labels";
import { orderNotesSchema } from "./packaging";
import { chosenProfile, listProfiles } from "./profiles";

// Build Your Brand drafts (docs/CHUNKS.md, P2.1): the packaging of the
// order a signed-in user is putting together on /launch, one per user: which
// saved brand profile it uses (./profiles.ts), the notes for the team and
// whether the label details were confirmed (./labels.ts). The products and quantities are in the Launch cart
// (./cart.ts). Callers check the session and pass the signed-in user's id;
// nothing here trusts the browser, and everything is checked again when the
// order is placed (./orders.ts).

// ─── Products ───────────────────────────────────────────────────────────────

/** Products that can be ordered in the buyer's packaging right now. */
export const brandProductWhere = {
  active: true,
  comingSoon: false,
  brandEligible: true,
  brandMinQty: { gte: 1 },
  brandUnitPricePaise: { gte: 1 },
  brandUnitLabel: { not: null },
} satisfies Prisma.ProductWhereInput;

export const brandProductSelect = {
  id: true,
  slug: true,
  name: true,
  packSize: true,
  medicineType: true,
  system: true,
  gstRate: true,
  active: true,
  comingSoon: true,
  brandEligible: true,
  brandMinQty: true,
  brandUnitPricePaise: true,
  brandUnitLabel: true,
  brandMaxMrpPaise: true,
  brandTiers: { select: { minQuantity: true, pricePaise: true } },
  form: { select: { key: true, name: true, glyph: true } },
  brand: { select: { name: true } },
  // The main photo: the one marked "main", else the first in the shop.
  images: {
    where: { shopUse: { not: null } },
    orderBy: [{ shopUse: "desc" }, { sortOrder: "asc" }, { id: "asc" }],
    take: 1,
    select: { id: true, alt: true },
  },
  variants: {
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { key: true, name: true, style: true },
  },
} satisfies Prisma.ProductSelect;

export type BrandProductRow = Prisma.ProductGetPayload<{ select: typeof brandProductSelect }>;

export type BrandProduct = {
  id: number;
  slug: string;
  name: string;
  packSize: string;
  /** "AYURVEDIC" (Classical) or "PATENT". */
  medicineType: string;
  /** "AYURVEDA" or "UNANI". */
  system: string;
  gstRate: number;
  formKey: string;
  formName: string;
  glyph: string | null;
  makerName: string | null;
  image: { src: string; alt: string } | null;
  /** The label variants a buyer picks from (the four defaults until set). */
  variants: BrandVariant[];
  terms: BrandTerms;
  /**
   * Units that can be made from the components in stock (a multiple of the
   * minimum), or null when nothing limits it (no recipe yet).
   */
  makeable: number | null;
  /**
   * The product's sizes open for branding (this one included), smallest MRP
   * first; empty when it comes in one size only. Filled on step 1 and the
   * product page.
   */
  sizes: SizeOption[];
};

/** The admin's batch-saving steps (the same for every product without its own). */
export async function getBatchSteps(): Promise<readonly BatchStep[]> {
  return (await getSetting("brand.batchDiscounts")).steps;
}

export function toBrandProduct(
  row: BrandProductRow,
  makeable: number | null = null,
  sizes: SizeOption[] = [],
  batchSteps: readonly BatchStep[] = [],
): BrandProduct | null {
  const terms = row.active && !row.comingSoon ? brandTermsOf(row, batchSteps) : null;
  if (!terms) return null;
  const image = row.images[0];
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    packSize: row.packSize,
    medicineType: row.medicineType,
    system: row.system,
    gstRate: row.gstRate,
    formKey: row.form.key,
    formName: row.form.name,
    glyph: row.form.glyph,
    makerName: row.brand?.name ?? null,
    image: image ? { src: productImageSrc(image.id), alt: image.alt } : null,
    variants: toBrandVariants(row.variants, copy.customise.themes),
    terms,
    makeable,
    sizes,
  };
}

/** Products per page on step 1. */
export const BRAND_PRODUCTS_PAGE_SIZE = CATALOGUE_PAGE_SIZE;

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);
const keyParam = z
  .preprocess(first, z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,64}$/).optional())
  .catch(undefined);
const rupeesParam = z
  .preprocess(first, z.coerce.number().int().min(0).max(10_000_000).optional())
  .catch(undefined);

/** Step 1's filters from the URL; anything invalid is dropped, not an error. */
export const brandFiltersSchema = z.object({
  q: z
    .preprocess(first, z.string().trim().max(100).optional())
    .transform((value) => value || undefined)
    .catch(undefined),
  form: keyParam,
  area: keyParam,
  maker: keyParam,
  type: z.preprocess(first, z.enum(medicineTypes).optional()).catch(undefined),
  system: z.preprocess(first, z.enum(productSystems).optional()).catch(undefined),
  pack: z
    .preprocess(first, z.string().trim().max(40).optional())
    .transform((value) => value || undefined)
    .catch(undefined),
  minPrice: rupeesParam,
  maxPrice: rupeesParam,
  sort: z.preprocess(first, z.enum(brandSorts)).catch("featured"),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000)).catch(1),
});

export type BrandFilterOption = { key: string; name: string; icon?: string | null };

export type BrandProductFilters = {
  q?: string;
  form?: string;
  area?: string;
  maker?: string;
  /** Patent or Ayurvedic section; unset shows both. */
  type?: (typeof medicineTypes)[number];
  /** Ayurveda or Unani (Classical section). */
  system?: (typeof productSystems)[number];
  /** One pack size, e.g. "450 ml". */
  pack?: string;
  /** Branded price range in whole rupees, both ends included. */
  minPrice?: number;
  maxPrice?: number;
  sort?: BrandSort;
  page?: number;
};

export type BrandProductListing = {
  /** The filters in use, with unknown keys and a flipped or out-of-range price dropped. */
  filters: Required<Pick<BrandProductFilters, "sort" | "page">> &
    Omit<BrandProductFilters, "sort" | "page">;
  products: BrandProduct[];
  /** Products matching the filters, over all pages. */
  total: number;
  page: number;
  pageCount: number;
  /** Choices that have at least one eligible product, for the filters. */
  forms: (BrandFilterOption & { count: number })[];
  areas: BrandFilterOption[];
  makers: BrandFilterOption[];
  /** Pack sizes among the eligible products of this section, most common first. */
  packs: string[];
  /** Cheapest and dearest branded price among all eligible products, in whole rupees. */
  priceRange: { min: number; max: number };
  /** Eligible products in all, before any filter. */
  totalEligible: number;
};

function brandOrderFor(sort: BrandSort): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ brandUnitPricePaise: "asc" }, { id: "asc" }];
    case "price-desc":
      return [{ brandUnitPricePaise: "desc" }, { id: "asc" }];
    case "name":
      return [{ name: "asc" }, { id: "asc" }];
    case "newest":
      return [{ createdAt: "desc" }, { id: "desc" }];
    case "featured":
      return [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }];
  }
}

/** Eligible products for step 1, filtered, sorted and paged like the store listing. */
export async function listBrandProducts(
  filters: BrandProductFilters,
  paging: { pageSize?: number; /** Show every page up to the current one, for a "Show more" button. */ cumulative?: boolean } = {},
): Promise<BrandProductListing> {
  // The counts and filter choices stand for the cards shown: one per product,
  // so a size that is picked on its main product's page isn't counted again.
  const all = await db.product.findMany({
    where: { ...brandProductWhere, ...listedSizeWhere(brandProductWhere) },
    select: {
      brandUnitPricePaise: true,
      packSize: true,
      medicineType: true,
      system: true,
      form: { select: { key: true, name: true, sortOrder: true, id: true } },
      brand: { select: { key: true, name: true } },
      practiceAreas: {
        where: { active: true },
        select: { key: true, name: true, sortOrder: true, id: true },
      },
    },
  });
  const inSection = all.filter(
    (row) =>
      (!filters.type || row.medicineType === filters.type) &&
      (!filters.system || row.system === filters.system),
  );
  // v10 groups the forms broadly; each group counts the section's products.
  // Forms the admin lists for this page but the groups don't cover get a row too.
  const railForms = await readRailForms("buildBrand");
  const forms = buildRail(railForms, inSection.map((row) => ({ formKey: row.form.key })));
  // The care-area choices are the active practice areas the admin lists on Build Your Brand (Categories: "Show on Build Your Brand").
  const areas = (
    await db.category.findMany({
      where: { kind: "PRACTICE_AREA", active: true, showInBuildBrand: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { key: true, name: true },
    })
  ).map(({ key, name }) => ({ key, name }));
  const makers = [
    ...new Map(all.flatMap((row) => (row.brand ? [[row.brand.key, row.brand] as const] : []))).values(),
  ]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ key, name }) => ({ key, name }));

  // Pack choices cover every size, not just the one shown on the card.
  const allSizes = await db.product.findMany({
    where: brandProductWhere,
    select: { packSize: true, medicineType: true, system: true },
  });
  const packCounts = new Map<string, number>();
  for (const row of allSizes.filter(
    (r) => (!filters.type || r.medicineType === filters.type) && (!filters.system || r.system === filters.system),
  )) {
    const label = packLabel(row.packSize);
    packCounts.set(label, (packCounts.get(label) ?? 0) + 1);
  }
  const packs = [...packCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([pack]) => pack);
  const rawPacks = (label: string) => [...new Set(allSizes.map((row) => row.packSize))].filter((raw) => packLabel(raw) === label);

  const prices = all.map((row) => (row.brandUnitPricePaise ?? 0) / 100);
  const priceRange = prices.length
    ? { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) }
    : { min: 0, max: 0 };

  const known = (list: BrandFilterOption[], key: string | undefined) =>
    key && list.some((option) => option.key === key) ? key : undefined;
  // A price at the end of the range is the same as no limit.
  let minPrice = filters.minPrice !== undefined && filters.minPrice > priceRange.min ? filters.minPrice : undefined;
  let maxPrice = filters.maxPrice !== undefined && filters.maxPrice < priceRange.max ? filters.maxPrice : undefined;
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }
  const used = {
    q: filters.q,
    form: known(forms, filters.form),
    area: known(areas, filters.area),
    maker: known(makers, filters.maker),
    type: filters.type,
    system: filters.system,
    pack: filters.pack && packs.includes(filters.pack) ? filters.pack : undefined,
    minPrice,
    maxPrice,
    sort: filters.sort ?? "featured",
  };

  const where: Prisma.ProductWhereInput = {
    ...brandProductWhere,
    ...(used.form && {
      form: { is: { key: { in: railFormKeys(forms, railForms, used.form) ?? [] } } },
    }),
    ...(used.area && { practiceAreas: { some: { key: used.area } } }),
    ...(used.maker && { brand: { is: { key: used.maker } } }),
    ...(used.type && { medicineType: used.type }),
    ...(used.system && { system: used.system }),
    ...(used.pack && { packSize: { in: rawPacks(used.pack) } }),
    // Rupees are whole numbers in the filter, so the top is inclusive up to ₹x.99.
    ...((minPrice !== undefined || maxPrice !== undefined) && {
      brandUnitPricePaise: {
        gte: Math.max(1, (minPrice ?? 0) * 100),
        ...(maxPrice !== undefined && { lt: (maxPrice + 1) * 100 }),
      },
    }),
    ...searchWhere(used.q),
    // One card per product: other sizes are picked on its page. A pack filter
    // looks at every size, so a product shows when the chosen size is one of its
    // sizes, and its card is that size.
    ...(!used.pack && listedSizeWhere(brandProductWhere)),
  };
  const total = await db.product.count({ where });
  const pageSize = paging.pageSize ?? BRAND_PRODUCTS_PAGE_SIZE;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filters.page ?? 1), pageCount);
  const rows = await db.product.findMany({
    where,
    // Products with photos first only in the default (featured) view; a chosen
    // sort applies to the whole list.
    orderBy:
      used.sort === "featured"
        ? [{ images: { _count: "desc" } }, ...brandOrderFor(used.sort)]
        : brandOrderFor(used.sort),
    skip: paging.cumulative ? 0 : (page - 1) * pageSize,
    take: paging.cumulative ? page * pageSize : pageSize,
    select: brandProductSelect,
  });
  const ids = rows.map((row) => row.id);
  const [makeable, sizes, batchSteps] = await Promise.all([
    makeableByProduct(ids),
    sizeOptionsFor(ids, brandProductWhere),
    getBatchSteps(),
  ]);
  return {
    filters: { ...used, page },
    products: rows.flatMap(
      (row) => toBrandProduct(row, makeable.get(row.id) ?? null, sizes.get(row.id), batchSteps) ?? [],
    ),
    total,
    page,
    pageCount,
    forms,
    areas,
    makers,
    packs,
    priceRange,
    totalEligible: all.length,
  };
}

/** One eligible product, or null (unknown, hidden or not open for branding). */
export async function findBrandProduct(
  productId: number,
  client: Prisma.TransactionClient = db,
): Promise<BrandProduct | null> {
  const row = await client.product.findUnique({
    where: { id: productId },
    select: brandProductSelect,
  });
  if (!row) return null;
  return toBrandProduct(
    row,
    (await makeableByProduct([productId], client)).get(productId) ?? null,
    [],
    await getBatchSteps(),
  );
}

/** One eligible product by its slug, or null (the product's page at /launch/[slug]). */
export async function findBrandProductBySlug(slug: string): Promise<BrandProduct | null> {
  const row = await db.product.findUnique({ where: { slug }, select: brandProductSelect });
  if (!row) return null;
  const [makeable, sizes] = await Promise.all([
    makeableByProduct([row.id]),
    sizeOptionsFor([row.id], brandProductWhere),
  ]);
  return toBrandProduct(row, makeable.get(row.id) ?? null, sizes.get(row.id), await getBatchSteps());
}

export type BrandVariantPhoto = { src: string; alt: string };

/**
 * The admin's photo for each label variant of a product, by variant key (the
 * first by order when a variant has more than one). Variants without a photo
 * are left out, and the page draws the pack for them.
 */
export async function brandVariantPhotos(
  productId: number,
): Promise<Record<string, BrandVariantPhoto>> {
  const rows = await db.productImage.findMany({
    where: { productId, variant: { not: null } },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, alt: true, variant: true },
  });
  const photos: Record<string, BrandVariantPhoto> = {};
  for (const row of rows) {
    if (row.variant) photos[row.variant] ??= { src: productImageSrc(row.id), alt: row.alt };
  }
  return photos;
}

// ─── Drafts ─────────────────────────────────────────────────────────────────

export type BrandDraftView = {
  /** The profile picked for this order (null: the default profile is used). */
  profileId: number | null;
  notes: string | null;
  packagingDone: boolean;
  updatedAt: Date;
};

export async function readDraft(userId: string): Promise<BrandDraftView | null> {
  const draft = await db.brandDraft.findUnique({ where: { userId } });
  if (!draft) return null;
  return {
    profileId: draft.profileId,
    notes: draft.notes,
    packagingDone: draft.packagingDone,
    updatedAt: draft.updatedAt,
  };
}

/** True when the user's Launch cart has at least one product. */
async function hasCart(userId: string): Promise<boolean> {
  return (await db.brandCartItem.count({ where: { userId } })) > 0;
}

export type PackagingResult =
  | { ok: true }
  | { ok: false; noProduct: true }
  | { ok: false; noProfile: true }
  | { ok: false; noLogo: true }
  | { ok: false; notesError: string }
  /** The MRP per pack is missing or unusable for these products (see packMrpProblem). */
  | { ok: false; mrpProblems: Map<number, "missing" | "low" | "high"> }
  /** Some product's label text is over its limit (or has no brand name). */
  | { ok: false; labelProblems: Map<number, LabelProblem[]> };

/**
 * Step 2 (brand details): confirms the packaging of the order: the brand
 * profile (it needs a logo), the notes for the team and every product's label
 * details, which `labels` are the typed values of (only the differences from
 * the profile are kept; see ./labels.ts). The step is only done when every
 * label fits. `mrps` (whole rupees per product, from the brand details form)
 * must cover every product in the cart when given; they are saved on the
 * cart lines.
 */
export async function savePackaging(
  userId: string,
  input: { notes?: string; labels?: Map<number, LabelValues>; mrps?: Map<number, number> },
): Promise<PackagingResult> {
  if (!(await hasCart(userId))) return { ok: false, noProduct: true };
  const notes = orderNotesSchema.safeParse({ notes: input.notes ?? "" });
  if (!notes.success) return { ok: false, notesError: copy.packaging.errors.notes };
  const draft = await db.brandDraft.findUnique({ where: { userId }, select: { profileId: true } });
  const profiles = await listProfiles(userId);
  const profile = chosenProfile(profiles, draft);
  if (!profile) return { ok: false, noProfile: true };
  if (!profile.logo) return { ok: false, noLogo: true };

  const { mrps } = input;
  if (mrps) {
    const cart = await db.brandCartItem.findMany({
      where: { userId },
      select: { productId: true, product: { select: brandProductSelect } },
    });
    const mrpProblems = new Map<number, "missing" | "low" | "high">();
    const batchSteps = await getBatchSteps();
    for (const row of cart) {
      const product = toBrandProduct(row.product, null, [], batchSteps);
      // A product no longer open for branding is reported by the cart itself.
      if (!product) continue;
      const problem = packMrpProblem(
        mrps.get(row.productId) ?? 0,
        product.terms.unitPricePaise,
        product.terms.maxMrpPaise,
      );
      if (problem) mrpProblems.set(row.productId, problem);
    }
    if (mrpProblems.size > 0) return { ok: false, mrpProblems };
    await db.$transaction(
      cart.map((row) =>
        db.brandCartItem.updateMany({
          where: { userId, productId: row.productId },
          data: { packMrpPaise: (mrps.get(row.productId) ?? 0) * 100 },
        }),
      ),
    );
  }

  const { problems } = await saveLabelDetails(userId, profile, input.labels ?? new Map());
  // The brand and the notes are kept even when a label still needs work.
  await db.brandDraft.upsert({
    where: { userId },
    create: { userId, profileId: profile.id, notes: notes.data.notes, packagingDone: problems.size === 0 },
    update: { profileId: profile.id, notes: notes.data.notes, packagingDone: problems.size === 0 },
  });
  if (problems.size > 0) return { ok: false, labelProblems: problems };
  return { ok: true };
}
