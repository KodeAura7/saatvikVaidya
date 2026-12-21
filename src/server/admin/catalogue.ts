import "server-only";
import { z } from "zod";
import { admin as copy } from "@/content/admin";
import { brand as brandCopy } from "@/content/brand";
import { sortField, type Sort } from "@/lib/admin-sort";
import {
  MAX_BRAND_MIN_QTY,
  MAX_BRAND_TIERS,
  MAX_BRAND_UNITS,
  MAX_BRAND_UNIT_PRICE_PAISE,
  defaultBrandMaxMrpPaise,
} from "@/lib/brand";
import { MAX_PACK_MRP_RUPEES } from "@/lib/brand-theme";
import { randomBytes } from "node:crypto";
import {
  MAX_BRAND_VARIANTS,
  MAX_VARIANT_NAME,
  brandThemeKeys,
  toBrandVariants,
  variantKeyPattern,
  type BrandThemeKey,
  type BrandVariant,
} from "@/lib/brand-theme";
import type { Prisma } from "@/generated/prisma/client";
import {
  MAX_BULK_TIERS,
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_SECTIONS,
  MAX_SECTION_BODY,
  MAX_SECTION_LABEL,
  gstRates,
  productSystems,
  medicineTypes,
  productImageUpload,
  productSlugPattern,
  slugify,
} from "@/lib/catalogue";
import type { PhotoProduct } from "@/lib/bulk-photos";
import { paiseToRupeeInput, rupeesToPaise } from "@/lib/format";
import { db } from "@/server/db";
import { makeableByProduct, sellableByProduct } from "@/server/inventory/availability";
import { ensureProductItem } from "@/server/inventory/engine";
import { deleteFilesQuietly, getStorage, newFileKey } from "@/server/storage";
import { checkUpload } from "@/server/storage/files";
import { createdFields, diffFields, logAdminAction } from "./audit";
import {
  blankToNull,
  checkbox,
  fieldErrorsOf,
  optionalText,
  requiredText,
  sortOrder,
} from "./form";

// The catalogue in the admin panel (/admin/catalogue): products with their
// prices, bulk tiers, stock and images. Callers (server actions and the image
// upload route) check the admin session first and pass the admin's id as
// `actorId`. Products are usually hidden rather than deleted; deleting is for
// products that should leave for good (orders keep their own copy of the
// name and price, see deleteProduct).

const errors = copy.catalogue.errors;
const brandErrors = brandCopy.catalogue.errors;
const imageErrors = copy.catalogue.images.errors;

export const ADMIN_PRODUCTS_PAGE_SIZE = 20;
/** Rows-per-page choices on the catalogue list. */
export const ADMIN_PRODUCTS_PAGE_SIZES = [15, 20, 50, 100] as const;

/** ₹10,00,000: far above any single product, well inside an INT column. */
const MAX_PAISE = 100_000_000;

// ─── Form input ─────────────────────────────────────────────────────────────

function wholeNumber(min: number, max: number, message: string) {
  return z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.coerce.number({ error: message }).int(message).min(min, message).max(max, message),
  );
}

const tierRowSchema = z.object({
  minQuantity: z.string().trim(),
  price: z.string().trim(),
});

const productFormSchema = z
  .object({
    name: requiredText(160, errors.name),
    slug: z.preprocess(
      blankToNull,
      z
        .string({ error: errors.slug })
        .trim()
        .toLowerCase()
        .max(120, errors.slug)
        .regex(productSlugPattern, errors.slug)
        .nullable(),
    ),
    // Build Your Brand products have no brand (checked in the transform); Top Brands products need one.
    brandId: z.preprocess(blankToNull, z.coerce.number({ error: errors.brand }).int(errors.brand).positive(errors.brand).nullable()),
    formId: z.coerce.number({ error: errors.form }).int(errors.form).positive(errors.form),
    practiceAreaIds: z
      .array(z.coerce.number().int().positive(), { error: errors.practiceAreas })
      .max(50, errors.practiceAreas),
    medicineType: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.enum(medicineTypes).default("AYURVEDIC")),
    system: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.enum(productSystems, { error: errors.system }).default("AYURVEDA")),
    packSize: requiredText(60, errors.packSize),
    description: requiredText(5000, errors.description),
    ingredients: optionalText(5000, errors.longText),
    dosage: optionalText(5000, errors.longText),
    // Required unless the product is "Coming soon" (checked in the transform).
    mrp: z.string({ error: errors.mrp }).trim(),
    professionalPrice: z.string({ error: errors.professionalPrice }).trim(),
    gstRate: z.coerce
      .number({ error: errors.gstRate })
      .refine((rate) => (gstRates as readonly number[]).includes(rate), errors.gstRate),
    hsnCode: z
      .string({ error: errors.hsnCode })
      .trim()
      .regex(/^(?:\d{4}|\d{6}|\d{8})$/, errors.hsnCode),
    moq: wholeNumber(1, 10_000, errors.moq),
    tiers: z.array(tierRowSchema).max(MAX_BULK_TIERS),
    brandTiers: z.array(tierRowSchema).max(MAX_BRAND_TIERS),
    active: checkbox,
    featured: checkbox,
    isSample: checkbox,
    comingSoon: checkbox,
    sortOrder: sortOrder("Check this field."),
    brandEligible: checkbox,
    brandMinQty: z.preprocess(blankToNull, z.string().trim().nullable()),
    brandUnitPrice: z.preprocess(blankToNull, z.string().trim().nullable()),
    brandMaxMrp: z.preprocess(blankToNull, z.string().trim().max(14).nullable()),
    /** The pack's label spec (blank: the general spec). */
    labelSpecId: z.preprocess(
      (value) => (blankToNull(value) === null ? null : Number(value)),
      z.number({ error: brandErrors.labelSpec }).int(brandErrors.labelSpec).positive(brandErrors.labelSpec).nullable(),
    ),
    brandUnitLabel: z.preprocess(
      blankToNull,
      z.string({ error: brandErrors.unitLabel }).trim().max(30, brandErrors.unitLabel).nullable(),
    ),
  })
  .transform((data, ctx) => {
    const slug = data.slug ?? slugify(data.name);
    if (!slug) ctx.addIssue({ code: "custom", path: ["slug"], message: errors.slug });

    // Prices: needed, unless the product is Coming soon, where blank means
    // "not announced yet" and is stored as 0. A price that is typed is checked.
    const price = (text: string, message: string, path: string) => {
      if (text === "" && data.comingSoon) return 0;
      const paise = rupeesToPaise(text);
      if (paise === null || paise <= 0 || paise > MAX_PAISE) {
        ctx.addIssue({ code: "custom", path: [path], message });
        return 0;
      }
      return paise;
    };
    const mrp = price(data.mrp, errors.mrp, "mrp");
    const professionalPrice = price(data.professionalPrice, errors.professionalPrice, "professionalPrice");
    if (mrp > 0 && professionalPrice > mrp) {
      ctx.addIssue({
        code: "custom",
        path: ["professionalPrice"],
        message: errors.professionalPrice,
      });
    }
    if (data.comingSoon && (mrp === 0) !== (professionalPrice === 0)) {
      // Both or neither: one price without the other makes no sense.
      ctx.addIssue({
        code: "custom",
        path: [mrp === 0 ? "mrp" : "professionalPrice"],
        message: mrp === 0 ? errors.mrp : errors.professionalPrice,
      });
    }

    // Tiers: blank rows are skipped; each filled one needs a larger quantity
    // and a lower price than the one before, below the professional price.
    const bulkTiers: { minQuantity: number; pricePaise: number }[] = [];
    data.tiers.forEach((row, index) => {
      if (!row.minQuantity && !row.price) return;
      const path = (field: string) => ["tiers", index, field];
      if (!row.minQuantity || !row.price) {
        ctx.addIssue({
          code: "custom",
          path: path(row.minQuantity ? "price" : "minQuantity"),
          message: errors.tierIncomplete,
        });
        return;
      }
      const previous = bulkTiers.at(-1);
      const minQuantity = /^\d{1,7}$/.test(row.minQuantity) ? Number(row.minQuantity) : NaN;
      if (
        !(minQuantity >= 2 && minQuantity <= 1_000_000) ||
        (previous && minQuantity <= previous.minQuantity)
      ) {
        ctx.addIssue({ code: "custom", path: path("minQuantity"), message: errors.tierMin });
        return;
      }
      const pricePaise = rupeesToPaise(row.price);
      const ceiling = previous?.pricePaise ?? (professionalPrice > 0 ? professionalPrice : Number.POSITIVE_INFINITY);
      if (pricePaise === null || pricePaise <= 0 || pricePaise >= ceiling) {
        ctx.addIssue({ code: "custom", path: path("price"), message: errors.tierPrice });
        return;
      }
      bulkTiers.push({ minQuantity, pricePaise });
    });

    // Build Your Brand terms (P2.1): optional, but each filled one must be
    // valid, and all three are needed to open the product for branding.
    const brandMinQty =
      data.brandMinQty === null
        ? null
        : /^\d{1,5}$/.test(data.brandMinQty) &&
            Number(data.brandMinQty) >= 1 &&
            Number(data.brandMinQty) <= MAX_BRAND_MIN_QTY
          ? Number(data.brandMinQty)
          : NaN;
    if (Number.isNaN(brandMinQty)) {
      ctx.addIssue({ code: "custom", path: ["brandMinQty"], message: brandErrors.minQty });
    }
    const brandPricePaise = data.brandUnitPrice === null ? null : rupeesToPaise(data.brandUnitPrice);
    const brandPriceValid =
      brandPricePaise !== null && brandPricePaise > 0 && brandPricePaise <= MAX_BRAND_UNIT_PRICE_PAISE;
    if (data.brandUnitPrice !== null && !brandPriceValid) {
      ctx.addIssue({ code: "custom", path: ["brandUnitPrice"], message: brandErrors.unitPrice });
    }
    // Highest MRP per pack: blank means 10 times the branded price.
    let brandMaxMrpPaise: number | null = null;
    if (data.brandMaxMrp !== null) {
      const paise = rupeesToPaise(data.brandMaxMrp);
      if (
        paise === null ||
        paise > MAX_PACK_MRP_RUPEES * 100 ||
        (brandPriceValid && brandPricePaise !== null ? paise < brandPricePaise : paise <= 0)
      ) {
        ctx.addIssue({ code: "custom", path: ["brandMaxMrp"], message: brandErrors.maxMrp });
      } else {
        brandMaxMrpPaise = paise;
      }
    } else if (brandPriceValid && brandPricePaise !== null) {
      brandMaxMrpPaise = defaultBrandMaxMrpPaise(brandPricePaise);
    }

    if (data.brandEligible) data.brandId = null;

    if (
      data.brandEligible &&
      (data.brandMinQty === null || data.brandUnitPrice === null || data.brandUnitLabel === null)
    ) {
      ctx.addIssue({ code: "custom", path: ["brandEligible"], message: brandErrors.needed });
    }

    // Brand bulk tiers: like the store's, above the brand minimum and below
    // the branded price (and the tier before). They need those two first.
    const brandTiers: { minQuantity: number; pricePaise: number }[] = [];
    data.brandTiers.forEach((row, index) => {
      if (!row.minQuantity && !row.price) return;
      const path = (field: string) => ["brandTiers", index, field];
      if (!row.minQuantity || !row.price) {
        ctx.addIssue({
          code: "custom",
          path: path(row.minQuantity ? "price" : "minQuantity"),
          message: brandErrors.tierIncomplete,
        });
        return;
      }
      if (brandMinQty === null || Number.isNaN(brandMinQty) || !brandPriceValid || brandPricePaise === null) {
        ctx.addIssue({ code: "custom", path: path("minQuantity"), message: brandErrors.tierNeedsTerms });
        return;
      }
      const previous = brandTiers.at(-1);
      const minQuantity = /^\d{1,6}$/.test(row.minQuantity) ? Number(row.minQuantity) : NaN;
      if (
        !(minQuantity > brandMinQty && minQuantity <= MAX_BRAND_UNITS) ||
        (previous && minQuantity <= previous.minQuantity)
      ) {
        ctx.addIssue({ code: "custom", path: path("minQuantity"), message: brandErrors.tierMin });
        return;
      }
      const pricePaise = rupeesToPaise(row.price);
      const ceiling = previous?.pricePaise ?? brandPricePaise;
      if (pricePaise === null || pricePaise <= 0 || pricePaise >= ceiling) {
        ctx.addIssue({ code: "custom", path: path("price"), message: brandErrors.tierPrice });
        return;
      }
      brandTiers.push({ minQuantity, pricePaise });
    });

    return {
      name: data.name,
      slug,
      brandId: data.brandId,
      formId: data.formId,
      practiceAreaIds: [...new Set(data.practiceAreaIds)].sort((a, b) => a - b),
      system: data.system,
      medicineType: data.medicineType,
      packSize: data.packSize,
      description: data.description,
      ingredients: data.ingredients,
      dosage: data.dosage,
      mrpPaise: mrp,
      professionalPricePaise: professionalPrice,
      gstRate: data.gstRate,
      hsnCode: data.hsnCode,
      moq: data.moq,
      active: data.active,
      featured: data.featured,
      isSample: data.isSample,
      comingSoon: data.comingSoon,
      sortOrder: data.sortOrder,
      brandEligible: data.brandEligible,
      brandMinQty: Number.isNaN(brandMinQty) ? null : brandMinQty,
      brandUnitPricePaise: brandPriceValid ? brandPricePaise : null,
      brandMaxMrpPaise,
      brandUnitLabel: data.brandUnitLabel,
      labelSpecId: data.labelSpecId,
      bulkTiers,
      brandTiers,
    };
  });

export type ProductInput = z.output<typeof productFormSchema>;

/**
 * Turns the form's flat values into the product input. Practice areas come
 * from ticked `area-<id>` boxes and tiers from `tiers.<n>.minQuantity` /
 * `tiers.<n>.price` (brand tiers: `brandTiers.<n>....`), so a failed save
 * can show every value again.
 */
export function parseProductForm(
  values: Record<string, string>,
):
  | { success: true; data: ProductInput }
  | { success: false; fieldErrors: Record<string, string> } {
  const practiceAreaIds = Object.entries(values)
    .filter(([name, value]) => /^area-\d{1,10}$/.test(name) && value === "on")
    .map(([name]) => name.slice("area-".length));
  const tiers = Array.from({ length: MAX_BULK_TIERS }, (_, index) => ({
    minQuantity: values[`tiers.${index}.minQuantity`] ?? "",
    price: values[`tiers.${index}.price`] ?? "",
  }));
  const brandTiers = Array.from({ length: MAX_BRAND_TIERS }, (_, index) => ({
    minQuantity: values[`brandTiers.${index}.minQuantity`] ?? "",
    price: values[`brandTiers.${index}.price`] ?? "",
  }));
  const parsed = productFormSchema.safeParse({ ...values, practiceAreaIds, tiers, brandTiers });
  // Top Brands products need a brand; Build Your Brand products have none. This
  // depends on a sibling field, so it is checked here (and shows with the other errors).
  const brandMissing = !["on", "true"].includes(values.brandEligible ?? "") && (values.brandId ?? "").trim() === "";
  if (parsed.success && !brandMissing) return { success: true, data: parsed.data };
  return {
    success: false,
    fieldErrors: { ...(parsed.success ? {} : fieldErrorsOf(parsed.error)), ...(brandMissing ? { brandId: errors.brand } : {}) },
  };
}

// ─── Reading ────────────────────────────────────────────────────────────────

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** A multi-select filter in the URL: `status=active,hidden` (or repeated). */
const many = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .filter((v): v is string => typeof v === "string")
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
const manyOf = <T extends string>(allowed: readonly T[]) =>
  z.unknown().optional().transform((raw): T[] => [...new Set(many(raw).filter((v): v is T => (allowed as readonly string[]).includes(v)))]);

export const PRODUCT_SORTS = ["order", "name", "brand", "price", "added"] as const;
export const PRODUCT_SORT_DEFAULT: Sort<(typeof PRODUCT_SORTS)[number]> = { key: "order", dir: "asc" };

/** The two product lines: shop (top brands) and Build Your Brand. */
export type ProductLine = "top" | "brand";

const ids = z
  .unknown()
  .optional()
  .transform((raw) => [...new Set(many(raw).map(Number).filter((n) => Number.isInteger(n) && n >= 1))]);
const rupees = z.preprocess(first, z.coerce.number().int().min(0).max(10_000_000).optional()).catch(undefined);

export const productFiltersSchema = z.object({
  q: z.preprocess(first, z.string().trim().max(100).optional()).catch(undefined),
  status: manyOf(["active", "hidden"] as const),
  brand: ids,
  stock: manyOf(["in", "out"] as const),
  images: manyOf(["with", "without"] as const),
  form: ids,
  area: ids,
  /** Price range on the MRP, in whole rupees. */
  minPrice: rupees,
  maxPrice: rupees,
  perPage: z
    .preprocess(
      first,
      z.coerce.number().refine((n): n is (typeof ADMIN_PRODUCTS_PAGE_SIZES)[number] => (ADMIN_PRODUCTS_PAGE_SIZES as readonly number[]).includes(n)),
    )
    .catch(ADMIN_PRODUCTS_PAGE_SIZE),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000)).catch(1),
  sort: sortField(PRODUCT_SORTS, PRODUCT_SORT_DEFAULT),
});

function productsOrderBy(sort: Sort<(typeof PRODUCT_SORTS)[number]>): Prisma.ProductOrderByWithRelationInput[] {
  const tail: Prisma.ProductOrderByWithRelationInput[] = [{ sortOrder: "asc" }, { id: "asc" }];
  switch (sort.key) {
    case "name":
      return [{ name: sort.dir }, ...tail];
    case "brand":
      return [{ brand: { name: sort.dir } }, { name: "asc" }, ...tail];
    case "price":
      return [{ mrpPaise: sort.dir }, ...tail];
    case "added":
      return [{ createdAt: sort.dir }, ...tail];
    default:
      return [{ sortOrder: sort.dir }, { id: sort.dir }];
  }
}

/**
 * The columns of the product table the admin can show or hide (the product
 * name and the row buttons are always there). The URL keeps the visible ones
 * as `cols=image,brand,gst`; no `cols` means the defaults.
 */
export const PRODUCT_COLUMNS = ["image", "name", "brand", "prices", "stock", "status", "form", "pack", "gst", "hsn", "moq", "system", "areas", "brandPrice", "updated"] as const;
export type ProductColumn = (typeof PRODUCT_COLUMNS)[number];
export const PRODUCT_COLUMN_DEFAULTS: readonly ProductColumn[] = ["image", "name", "brand", "prices", "stock", "status", "form", "system", "areas"];

/** The columns that make sense for a product line (Build Your Brand has no brand column; only it has a branded price). */
export const productColumnsFor = (line: ProductLine): ProductColumn[] =>
  PRODUCT_COLUMNS.filter((c) => (line === "brand" ? c !== "brand" : c !== "brandPrice"));

/** The default columns, in order, for a product line. */
export const defaultProductColumns = (line: ProductLine): ProductColumn[] =>
  PRODUCT_COLUMN_DEFAULTS.filter((c) => productColumnsFor(line).includes(c));

/**
 * Reads `cols` from the URL: the visible columns, in the order to show them.
 * Unknown or repeated names are dropped, the product name is always there
 * (added after the image if it was left out), and a missing `cols` gives the
 * defaults.
 */
export function parseProductColumns(raw: unknown, line: ProductLine = "top"): ProductColumn[] {
  if (raw === undefined) return defaultProductColumns(line);
  const allowed = productColumnsFor(line);
  const list = [...new Set(many(raw))].filter((c): c is ProductColumn => (allowed as readonly string[]).includes(c));
  if (!list.includes("name")) list.splice(list[0] === "image" ? 1 : 0, 0, "name");
  return list;
}

export type ProductFilters = z.infer<typeof productFiltersSchema>;

export async function listAdminProducts(filters: ProductFilters, line: ProductLine = "top") {
  const where: Prisma.ProductWhereInput = {
    brandEligible: line === "brand",
    // Picking both values (or none) is the same as no filter.
    ...(filters.status.length === 1 && { active: filters.status[0] === "active" }),
    ...(filters.q && {
      OR: [{ name: { contains: filters.q } }, { slug: { contains: filters.q } }],
    }),
    ...(filters.brand.length > 0 && { brandId: { in: filters.brand } }),
    ...(filters.form.length > 0 && { formId: { in: filters.form } }),
    ...(filters.area.length > 0 && { practiceAreas: { some: { id: { in: filters.area } } } }),
    ...((filters.minPrice !== undefined || filters.maxPrice !== undefined) && {
      mrpPaise: {
        ...(filters.minPrice !== undefined && { gte: filters.minPrice * 100 }),
        ...(filters.maxPrice !== undefined && { lte: filters.maxPrice * 100 }),
      },
    }),
    ...(filters.images.length === 1 && { images: { [filters.images[0] === "with" ? "some" : "none"]: { shopUse: { not: null } } } }),
  };
  if (filters.stock.length === 1) {
    // Stock is worked out per product (batches, holds, expiry), so find the
    // products on sale first and narrow the list to them (or to the rest).
    const all = await db.product.findMany({ where, select: { id: true } });
    const free = await sellableByProduct(all.map((product) => product.id));
    const inStock = all.filter((product) => (free.get(product.id) ?? 0) > 0).map((product) => product.id);
    where.id = filters.stock[0] === "in" ? { in: inStock } : { notIn: inStock };
  }
  const pageSize = filters.perPage;
  const total = await db.product.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(filters.page, pageCount);
  const products = await db.product.findMany({
    where,
    orderBy: productsOrderBy(filters.sort),
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      slug: true,
      name: true,
      mrpPaise: true,
      professionalPricePaise: true,
      active: true,
      featured: true,
      comingSoon: true,
      isSample: true,
      brandEligible: true,
      packSize: true,
      gstRate: true,
      hsnCode: true,
      moq: true,
      system: true,
      medicineType: true,
      brandMinQty: true,
      brandUnitPricePaise: true,
      updatedAt: true,
      formId: true,
      form: { select: { name: true } },
      practiceAreas: { select: { id: true } },
      brand: { select: { name: true } },
      _count: { select: { images: true } },
      variants: {
        orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
        select: { key: true, name: true, style: true },
      },
      images: {
        where: { shopUse: { not: null } },
        orderBy: [{ shopUse: "desc" }, { sortOrder: "asc" }, { id: "asc" }],
        take: 1,
        select: { id: true },
      },
    },
  });
  // The right figure per product type: units on sale for the shop, units
  // that can be made from components for a Launch product.
  const ids = products.map((product) => product.id);
  const sellable = await sellableByProduct(ids);
  const makeable = await makeableByProduct(products.filter((product) => product.brandEligible).map((product) => product.id));
  return {
    products: products.map(({ variants, _count, practiceAreas, ...product }) => ({
      ...product,
      areaIds: practiceAreas.map((area) => area.id),
      imageCount: _count.images,
      // Label variants a photo can be tagged with (Build Your Brand products only).
      variants: product.brandEligible ? toBrandVariants(variants, brandCopy.customise.themes) : [],
      shopStock: sellable.get(product.id) ?? 0,
      launchMakeable: product.brandEligible ? (makeable.get(product.id) ?? null) : undefined,
    })),
    total,
    page,
    pageCount,
  };
}

export async function getAdminProduct(id: number) {
  return db.product.findUnique({
    where: { id },
    include: {
      practiceAreas: { select: { id: true } },
      bulkTiers: { orderBy: { minQuantity: "asc" } },
      brandTiers: { orderBy: { minQuantity: "asc" } },
      images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      variants: {
        orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
        select: { key: true, name: true, style: true },
      },
      sections: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: { id: true, label: true, body: true },
      },
    },
  });
}

export type AdminProduct = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;

/**
 * Every product for the bulk photo upload (/admin/catalogue/photos): name,
 * brand, how many photos it has and its label variants (the four defaults
 * until set). Hidden products are included; Build Your Brand products first.
 */
export async function listPhotoUploadProducts(): Promise<PhotoProduct[]> {
  const products = await db.product.findMany({
    orderBy: [{ brandEligible: "desc" }, { name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      packSize: true,
      active: true,
      brandEligible: true,
      sizeOfId: true,
      brand: { select: { name: true } },
      _count: { select: { images: true } },
      variants: {
        orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
        select: { key: true, name: true, style: true },
      },
    },
  });
  return products.map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    brand: product.brand?.name ?? null,
    packSize: product.packSize,
    active: product.active,
    main: product.sizeOfId === null,
    brandEligible: product.brandEligible,
    imageCount: product._count.images,
    variants: product.brandEligible
      ? toBrandVariants(product.variants, brandCopy.customise.themes)
      : [],
  }));
}

/** Brands, forms and practice areas for the product form's choices. */
export async function readProductFormOptions() {
  const [brands, categories, labelSpecs] = await Promise.all([
    db.brand.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, name: true, active: true },
    }),
    db.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, name: true, kind: true, active: true },
    }),
    db.labelSpec.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, name: true } }),
  ]);
  return {
    labelSpecs,
    brands,
    forms: categories.filter((c) => c.kind === "FORM"),
    areas: categories.filter((c) => c.kind === "PRACTICE_AREA"),
  };
}

export type ProductFormOptions = Awaited<ReturnType<typeof readProductFormOptions>>;

/** A saved product as the form's starting values (amounts in rupees). */
export function productFormValues(
  product: AdminProduct,
): Record<string, string | number | boolean | null> {
  const values: Record<string, string | number | boolean | null> = {
    name: product.name,
    slug: product.slug,
    brandId: product.brandId,
    formId: product.formId,
    system: product.system,
    medicineType: product.medicineType,
    packSize: product.packSize,
    description: product.description,
    ingredients: product.ingredients,
    dosage: product.dosage,
    mrp: product.mrpPaise > 0 ? paiseToRupeeInput(product.mrpPaise) : "",
    professionalPrice: product.professionalPricePaise > 0 ? paiseToRupeeInput(product.professionalPricePaise) : "",
    gstRate: product.gstRate,
    hsnCode: product.hsnCode,
    moq: product.moq,
    active: product.active,
    featured: product.featured,
    isSample: product.isSample,
    comingSoon: product.comingSoon,
    sortOrder: product.sortOrder,
    brandEligible: product.brandEligible,
    brandMinQty: product.brandMinQty,
    brandUnitPrice:
      product.brandUnitPricePaise === null ? null : paiseToRupeeInput(product.brandUnitPricePaise),
    brandMaxMrp: product.brandMaxMrpPaise === null ? null : paiseToRupeeInput(product.brandMaxMrpPaise),
    brandUnitLabel: product.brandUnitLabel,
    labelSpecId: product.labelSpecId,
  };
  for (const area of product.practiceAreas) values[`area-${area.id}`] = true;
  product.bulkTiers.forEach((tier, index) => {
    values[`tiers.${index}.minQuantity`] = tier.minQuantity;
    values[`tiers.${index}.price`] = paiseToRupeeInput(tier.pricePaise);
  });
  product.brandTiers.forEach((tier, index) => {
    values[`brandTiers.${index}.minQuantity`] = tier.minQuantity;
    values[`brandTiers.${index}.price`] = paiseToRupeeInput(tier.pricePaise);
  });
  return values;
}

/** Starting values for a new product. */
export const newProductValues = {
  system: "AYURVEDA",
  medicineType: "AYURVEDIC",
  gstRate: 5,
  hsnCode: "3004",
  moq: 3,
  active: true,
  sortOrder: 0,
} satisfies Record<string, string | number | boolean>;

// ─── Create / update ────────────────────────────────────────────────────────

export type ProductResult =
  | { ok: true; id: number }
  | { ok: false; fieldErrors: Record<string, string> };

/** Unique clash (Prisma P2002), here only the slug. */
function isUniqueClash(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

/** Field errors for a brand, form or practice area that isn't valid. */
async function checkRelations(
  tx: Prisma.TransactionClient,
  input: ProductInput,
): Promise<Record<string, string> | null> {
  const [brand, form, areas] = await Promise.all([
    input.brandId === null ? Promise.resolve(true) : tx.brand.findUnique({ where: { id: input.brandId }, select: { id: true } }),
    tx.category.findFirst({
      where: { id: input.formId, kind: "FORM" },
      select: { id: true },
    }),
    tx.category.count({
      where: { id: { in: input.practiceAreaIds }, kind: "PRACTICE_AREA" },
    }),
  ]);
  const fieldErrors: Record<string, string> = {};
  if (input.labelSpecId !== null && !(await tx.labelSpec.findUnique({ where: { id: input.labelSpecId }, select: { id: true } }))) {
    fieldErrors.labelSpecId = brandErrors.labelSpec;
  }
  if (!brand) fieldErrors.brandId = errors.brand;
  if (!form) fieldErrors.formId = errors.form;
  if (areas !== input.practiceAreaIds.length) {
    fieldErrors.practiceAreaIds = errors.practiceAreas;
  }
  return Object.keys(fieldErrors).length ? fieldErrors : null;
}

/** The audit-log view of a product: its fields, with areas and tiers as text. */
function auditValues(input: {
  practiceAreaIds: number[];
  bulkTiers: { minQuantity: number; pricePaise: number }[];
  brandTiers: { minQuantity: number; pricePaise: number }[];
} & Record<string, unknown>) {
  const { practiceAreaIds, bulkTiers, brandTiers, ...fields } = input;
  const tierText = (tiers: { minQuantity: number; pricePaise: number }[]) =>
    tiers.map((t) => `${t.minQuantity}:${t.pricePaise}`).join(",");
  return {
    ...fields,
    practiceAreaIds: practiceAreaIds.join(","),
    bulkTiers: tierText(bulkTiers),
    brandTiers: tierText(brandTiers),
  };
}

const slugTaken = { ok: false as const, fieldErrors: { slug: errors.slugTaken } };

export async function createProduct(
  input: ProductInput,
  actorId: string,
): Promise<ProductResult> {
  const { practiceAreaIds, bulkTiers, brandTiers, ...fields } = input;
  try {
    return await db.$transaction(async (tx) => {
      const invalid = await checkRelations(tx, input);
      if (invalid) return { ok: false as const, fieldErrors: invalid };
      const product = await tx.product.create({
        data: {
          ...fields,
          practiceAreas: { connect: practiceAreaIds.map((id) => ({ id })) },
          bulkTiers: { create: bulkTiers },
          brandTiers: { create: brandTiers },
        },
        select: { id: true, name: true },
      });
      // Every product is a finished-goods stock item (stocked in Inventory).
      await ensureProductItem(tx, product);
      await logAdminAction(tx, {
        actorId,
        action: "product.create",
        resource: "Product",
        resourceId: product.id,
        changes: createdFields(auditValues(input)),
      });
      return { ok: true as const, id: product.id };
    });
  } catch (error) {
    if (isUniqueClash(error)) return slugTaken;
    throw error;
  }
}

/** Null when the product no longer exists. */
export async function updateProduct(
  id: number,
  input: ProductInput,
  actorId: string,
): Promise<ProductResult | null> {
  const { practiceAreaIds, bulkTiers, brandTiers, ...fields } = input;
  try {
    return await db.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        include: {
          practiceAreas: { select: { id: true }, orderBy: { id: "asc" } },
          bulkTiers: { orderBy: { minQuantity: "asc" } },
          brandTiers: { orderBy: { minQuantity: "asc" } },
        },
      });
      if (!existing) return null;
      const invalid = await checkRelations(tx, input);
      if (invalid) return { ok: false as const, fieldErrors: invalid };

      const changes = diffFields(
        auditValues({
          ...existing,
          practiceAreaIds: existing.practiceAreas.map((area) => area.id),
          bulkTiers: existing.bulkTiers,
          brandTiers: existing.brandTiers,
        }),
        auditValues(input),
      );
      if (Object.keys(changes).length === 0) return { ok: true as const, id };

      await tx.product.update({
        where: { id },
        data: {
          ...fields,
          practiceAreas: { set: practiceAreaIds.map((areaId) => ({ id: areaId })) },
          bulkTiers: { deleteMany: {}, create: bulkTiers },
          brandTiers: { deleteMany: {}, create: brandTiers },
        },
      });
      await logAdminAction(tx, {
        actorId,
        action: "product.update",
        resource: "Product",
        resourceId: id,
        changes,
      });
      return { ok: true as const, id };
    });
  } catch (error) {
    if (isUniqueClash(error)) return slugTaken;
    throw error;
  }
}

const deleteBlocks = ["inProgress", "prepared", "sizes"] as const;
export type DeleteProductBlock = (typeof deleteBlocks)[number];

/** Reads `?blocked=` on the Edit page after a refused delete. */
export function parseDeleteBlock(value: unknown): DeleteProductBlock | null {
  const text = Array.isArray(value) ? value[0] : value;
  return deleteBlocks.find((key) => key === text) ?? null;
}
export type DeleteProductResult =
  | { ok: true; brandEligible: boolean }
  | { ok: false; reason: DeleteProductBlock };

/**
 * Deletes a product for good, with its photos, tiers, carts and its shop
 * stock item. Past orders keep their lines (each holds a copy of the name
 * and price; OrderItem.productId becomes null). Refused while the product
 * is held for an order in progress, is in an open staff-prepared order (deleting
 * would drop that line; cancelled and placed ones don't block), or has other sizes linked to it. Null when the
 * product no longer exists.
 */
export async function deleteProduct(id: number, actorId: string): Promise<DeleteProductResult | null> {
  const result = await db.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        brandEligible: true,
        images: { select: { fileKey: true } },
        _count: { select: { sizes: true } },
        // Only open staff-prepared orders hold a product; cancelled and
        // placed ones are finished (a placed one became a real order that
        // keeps its own copy of the lines).
        assistedOrderItems: { where: { assistedOrder: { status: "open" } }, select: { id: true }, take: 1 },
      },
    });
    if (!product) return null;
    if (product._count.sizes > 0) return { ok: false as const, reason: "sizes" as const };
    if (product.assistedOrderItems.length > 0) return { ok: false as const, reason: "prepared" as const };
    const stock = await tx.stockItem.findUnique({ where: { productId: id }, select: { id: true } });
    if (stock) {
      const held = await tx.stockReservation.count({ where: { itemId: stock.id, status: "active" } });
      if (held > 0) return { ok: false as const, reason: "inProgress" as const };
      await tx.stockItem.delete({ where: { id: stock.id } });
    }
    await tx.product.delete({ where: { id } });
    await logAdminAction(tx, {
      actorId,
      action: "product.delete",
      resource: "Product",
      resourceId: id,
      changes: { name: { from: product.name, to: null }, slug: { from: product.slug, to: null } },
    });
    return { ok: true as const, brandEligible: product.brandEligible, fileKeys: product.images.map((i) => i.fileKey) };
  });
  if (!result || !result.ok) return result;
  await deleteFilesQuietly(result.fileKeys);
  return { ok: true, brandEligible: result.brandEligible };
}

// ─── Images ─────────────────────────────────────────────────────────────────

export const imageAltSchema = requiredText(200, imageErrors.alt);

/**
 * Which picture a photo is: "" (or missing) for a general photo, or a
 * variant key for that Build Your Brand variant's photo. Whether the product
 * has that variant is checked when saving.
 */
export const imageVariantSchema = z
  .union([z.literal(""), z.string().regex(variantKeyPattern)])
  .nullish()
  .transform((value): string | null => value || null);

/** Where a photo shows in the shop: "main", "gallery", or "" for nowhere. */
export const imageShopUseSchema = z
  .enum(["", "main", "gallery"])
  .nullish()
  .transform((value): "main" | "gallery" | null => value || null);

export type ImageShopUse = "main" | "gallery" | null;

export type ImageUploadError =
  | "notFound"
  | "tooMany"
  | "empty"
  | "tooLarge"
  | "fileType"
  /** The product has no variant with that key. */
  | "variant";

/** A product's label variants as buyers see them (the four defaults until set). */
async function productVariants(
  client: Prisma.TransactionClient,
  productId: number,
): Promise<BrandVariant[]> {
  const rows = await client.productVariant.findMany({
    where: { productId },
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { key: true, name: true, style: true },
  });
  return toBrandVariants(rows, brandCopy.customise.themes);
}

async function hasVariant(client: Prisma.TransactionClient, productId: number, key: string | null) {
  if (key === null) {
    // A Build Your Brand product's photos all belong to a template.
    const product = await client.product.findUnique({ where: { id: productId }, select: { brandEligible: true } });
    return !product?.brandEligible;
  }
  return (await productVariants(client, productId)).some((variant) => variant.key === key);
}

/**
 * The key of a Build Your Brand product's variant called `name` (ignoring
 * case), adding it when it's new. The first added variant on a product that
 * still has the four defaults saves those defaults too, so they stay. Null
 * when the product isn't a Build Your Brand one or already has the most
 * variants. Call inside a transaction with the product locked.
 */
async function findOrAddVariant(
  tx: Prisma.TransactionClient,
  productId: number,
  name: string,
  actorId: string,
): Promise<string | null> {
  const product = await tx.product.findUnique({ where: { id: productId }, select: { brandEligible: true } });
  if (!product?.brandEligible || name.length > MAX_VARIANT_NAME) return null;
  const current = await productVariants(tx, productId);
  const found = current.find((variant) => variant.name.toLowerCase() === name.toLowerCase());
  if (found) return found.key;
  if (current.length >= MAX_BRAND_VARIANTS) return null;
  const stored = await tx.productVariant.count({ where: { productId } });
  if (stored === 0) {
    for (const [index, variant] of current.entries()) {
      await tx.productVariant.create({
        data: { productId, key: variant.key, name: variant.name, style: variant.style, sortOrder: (index + 1) * 10 },
      });
    }
  }
  const key = `v${randomBytes(4).toString("hex")}`;
  const style = brandThemeKeys[current.length % brandThemeKeys.length];
  await tx.productVariant.create({
    data: { productId, key, name, style, sortOrder: (current.length + 1) * 10 },
  });
  await logAdminAction(tx, {
    actorId,
    action: "product.update",
    resource: "Product",
    resourceId: productId,
    changes: { variants: { from: describeVariants(current), to: `${describeVariants(current)}, ${name} (${style})` } },
  });
  return key;
}

/** Locks the product row so two uploads can't both take the last slot. */
async function lockProduct(tx: Prisma.TransactionClient, productId: number) {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM Product WHERE id = ${productId} FOR UPDATE`;
  return rows.length > 0;
}

/**
 * Checks and stores a photo, then adds it after the product's other images.
 * The file is written first; if the database step fails it's removed again.
 */
export async function addProductImage(options: {
  productId: number;
  bytes: Uint8Array;
  alt: string;
  /** A variant key for a Build Your Brand variant photo; null or missing: general. */
  variant?: string | null;
  /**
   * A Build Your Brand variant by name, any text: the product's variant with
   * that name (ignoring case) is used, else a new one is added. Wins over `variant`.
   */
  variantName?: string | null;
  /** Shop use; missing: "main" when the product has no shop photo, else none for a Build Your Brand template photo and "gallery" otherwise. */
  shopUse?: ImageShopUse;
  actorId: string;
}): Promise<{ ok: true; id: number } | { ok: false; error: ImageUploadError }> {
  const checked = checkUpload(options.bytes, productImageUpload);
  if (!checked.ok) return checked;

  const exists = await db.product.count({ where: { id: options.productId } });
  if (!exists) return { ok: false, error: "notFound" };

  const fileKey = newFileKey("products", String(options.productId), checked.extension);
  await getStorage().put(fileKey, options.bytes);

  let result: { ok: true; id: number } | { ok: false; error: ImageUploadError };
  try {
    result = await db.$transaction(async (tx) => {
      if (!(await lockProduct(tx, options.productId))) {
        return { ok: false as const, error: "notFound" as const };
      }
      const images = await tx.productImage.findMany({
        where: { productId: options.productId },
        select: { sortOrder: true },
      });
      if (images.length >= MAX_PRODUCT_IMAGES) {
        return { ok: false as const, error: "tooMany" as const };
      }
      let variantKey = options.variant ?? null;
      const typedName = options.variantName?.replace(/\s+/g, " ").trim();
      if (typedName) {
        const resolved = await findOrAddVariant(tx, options.productId, typedName, options.actorId);
        if (!resolved) return { ok: false as const, error: "variant" as const };
        variantKey = resolved;
      }
      if (!typedName && !(await hasVariant(tx, options.productId, variantKey))) {
        return { ok: false as const, error: "variant" as const };
      }
      const last = Math.max(0, ...images.map((image) => image.sortOrder));
      const hasMain = (await tx.productImage.count({ where: { productId: options.productId, shopUse: "main" } })) > 0;
      let shopUse: ImageShopUse = options.shopUse ?? (!hasMain ? "main" : variantKey ? null : "gallery");
      if (shopUse === "main" && hasMain) shopUse = "gallery";
      const image = await tx.productImage.create({
        data: {
          productId: options.productId,
          fileKey,
          contentType: checked.contentType,
          sizeBytes: options.bytes.byteLength,
          alt: options.alt,
          variant: variantKey,
          shopUse,
          sortOrder: last + 10,
        },
        select: { id: true },
      });
      await logAdminAction(tx, {
        actorId: options.actorId,
        action: "product.image.add",
        resource: "Product",
        resourceId: options.productId,
        changes: createdFields({
          imageId: image.id,
          alt: options.alt,
          variant: variantKey,
          shopUse,
        }),
      });
      return { ok: true as const, id: image.id };
    });
  } catch (error) {
    await deleteFilesQuietly([fileKey]);
    throw error;
  }
  if (!result.ok) await deleteFilesQuietly([fileKey]);
  return result;
}

/** False when the image no longer exists. */
export async function deleteProductImage(
  imageId: number,
  actorId: string,
): Promise<{ productId: number } | null> {
  const deleted = await db.$transaction(async (tx) => {
    const image = await tx.productImage.findUnique({ where: { id: imageId } });
    if (!image) return null;
    await tx.productImage.delete({ where: { id: imageId } });
    await logAdminAction(tx, {
      actorId,
      action: "product.image.delete",
      resource: "Product",
      resourceId: image.productId,
      changes: createdFields({ imageId, alt: image.alt }),
    });
    return image;
  });
  if (!deleted) return null;
  await deleteFilesQuietly([deleted.fileKey]);
  return { productId: deleted.productId };
}

/**
 * Swaps an image with its neighbour ("up" = earlier). Renumbers the
 * product's images 10, 20, 30... so the order stays clean.
 */
export async function moveProductImage(
  imageId: number,
  direction: "up" | "down",
  actorId: string,
): Promise<{ productId: number } | null> {
  return db.$transaction(async (tx) => {
    const image = await tx.productImage.findUnique({
      where: { id: imageId },
      select: { productId: true },
    });
    if (!image) return null;
    const images = await tx.productImage.findMany({
      where: { productId: image.productId },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const from = images.findIndex((row) => row.id === imageId);
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= images.length) return { productId: image.productId };
    [images[from], images[to]] = [images[to], images[from]];
    for (const [index, row] of images.entries()) {
      await tx.productImage.update({
        where: { id: row.id },
        data: { sortOrder: (index + 1) * 10 },
      });
    }
    await logAdminAction(tx, {
      actorId,
      action: "product.image.update",
      resource: "Product",
      resourceId: image.productId,
      changes: { imageId: { from: imageId, to: imageId }, position: { from: from + 1, to: to + 1 } },
    });
    return { productId: image.productId };
  });
}

/** Changes a photo's description and which variant (if any) it shows. */
export async function updateProductImageDetails(
  imageId: number,
  details: { alt: string; variant: string | null; shopUse: ImageShopUse },
  actorId: string,
): Promise<{ productId: number } | { error: "variant" } | null> {
  return db.$transaction(async (tx) => {
    const image = await tx.productImage.findUnique({ where: { id: imageId } });
    if (!image) return null;
    if (!(await hasVariant(tx, image.productId, details.variant))) {
      return { error: "variant" as const };
    }
    const changes = diffFields(
      { alt: image.alt, variant: image.variant, shopUse: image.shopUse },
      { alt: details.alt, variant: details.variant, shopUse: details.shopUse },
    );
    if (Object.keys(changes).length === 0) return { productId: image.productId };
    if (details.shopUse === "main") {
      // One main photo per product: the old one stays in the shop gallery.
      await tx.productImage.updateMany({
        where: { productId: image.productId, shopUse: "main", id: { not: imageId } },
        data: { shopUse: "gallery" },
      });
    }
    await tx.productImage.update({
      where: { id: imageId },
      data: { alt: details.alt, variant: details.variant, shopUse: details.shopUse },
    });
    await logAdminAction(tx, {
      actorId,
      action: "product.image.update",
      resource: "Product",
      resourceId: image.productId,
      changes: { imageId: { from: imageId, to: imageId }, ...changes },
    });
    return { productId: image.productId };
  });
}

// ─── Build Your Brand variants ──────────────────────────────────────────────

const variantErrors = copy.catalogue.variants.errors;

/** One variant as typed in the Variants form; `key` is "" for a new one. */
export type VariantInput = { key: string; name: string; style: BrandThemeKey };

const variantRowSchema = z.object({
  key: z.union([z.literal(""), z.string().regex(variantKeyPattern)]),
  name: z
    .string()
    .trim()
    .min(1, variantErrors.name(MAX_VARIANT_NAME))
    .max(MAX_VARIANT_NAME, variantErrors.name(MAX_VARIANT_NAME)),
  style: z.enum(brandThemeKeys, { error: variantErrors.style }),
});

/**
 * Reads the Variants form: one "variantKey", "variantName" and
 * "variantStyle" per row, in order. Field errors are keyed
 * "variantName-<index>" / "variantStyle-<index>"; "variants" is for the list.
 */
export function parseVariantsForm(
  getAll: (field: string) => unknown[],
): { ok: true; variants: VariantInput[] } | { ok: false; fieldErrors: Record<string, string> } {
  const keys = getAll("variantKey");
  const names = getAll("variantName");
  const styles = getAll("variantStyle");
  if (keys.length !== names.length || keys.length !== styles.length) {
    return { ok: false, fieldErrors: { variants: variantErrors.count(MAX_BRAND_VARIANTS) } };
  }
  if (keys.length < 1 || keys.length > MAX_BRAND_VARIANTS) {
    return { ok: false, fieldErrors: { variants: variantErrors.count(MAX_BRAND_VARIANTS) } };
  }
  const variants: VariantInput[] = [];
  const fieldErrors: Record<string, string> = {};
  keys.forEach((key, index) => {
    const parsed = variantRowSchema.safeParse({ key, name: names[index], style: styles[index] });
    if (parsed.success) {
      variants.push(parsed.data);
      return;
    }
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] === "style" ? "variantStyle" : "variantName";
      fieldErrors[`${field}-${index}`] ??= issue.message;
    }
    // A changed hidden key: the whole list is refused.
    if (parsed.error.issues.some((issue) => issue.path[0] === "key")) {
      fieldErrors.variants = variantErrors.count(MAX_BRAND_VARIANTS);
    }
  });
  const savedKeys = variants.map((variant) => variant.key).filter(Boolean);
  if (new Set(savedKeys).size !== savedKeys.length) {
    fieldErrors.variants = variantErrors.count(MAX_BRAND_VARIANTS);
  }
  return Object.keys(fieldErrors).length > 0 ? { ok: false, fieldErrors } : { ok: true, variants };
}

const describeVariants = (variants: { name: string; style: string }[]) =>
  variants.map((variant) => `${variant.name} (${variant.style})`).join(", ");

/**
 * Sets a product's label variants: renames, colours, order, new ones (a
 * fresh key) and removed ones. Photos of a removed variant become general
 * photos; cart lines that chose it fall back to the first variant when read.
 * Null when the product doesn't exist; "unknownKey" when a kept key isn't
 * one of the product's variants (a stale form).
 */
export async function saveProductVariants(
  productId: number,
  input: VariantInput[],
  actorId: string,
): Promise<{ productId: number } | { error: "unknownKey" } | null> {
  return db.$transaction(async (tx) => {
    // One save per product at a time; the row lock is on Product only.
    if (!(await lockProduct(tx, productId))) return null;
    const stored = await tx.productVariant.findMany({
      where: { productId },
      select: { key: true, name: true, style: true },
    });
    const before = await productVariants(tx, productId);
    const beforeKeys = new Set(before.map((variant) => variant.key));
    if (input.some((variant) => variant.key && !beforeKeys.has(variant.key))) {
      return { error: "unknownKey" as const };
    }
    const after = input.map((variant) => ({
      ...variant,
      key: variant.key || `v${randomBytes(4).toString("hex")}`,
    }));
    const changes = diffFields(
      { variants: describeVariants(before) },
      { variants: describeVariants(after) },
    );
    const sameOrder = before.map((v) => v.key).join() === after.map((v) => v.key).join();
    if (Object.keys(changes).length === 0 && sameOrder && stored.length > 0) {
      return { productId };
    }

    // Row by row, by exact key: a range delete takes gap locks in MySQL, and
    // two products saved at once could then deadlock.
    const afterKeys = new Set(after.map((variant) => variant.key));
    for (const row of stored) {
      if (!afterKeys.has(row.key)) {
        await tx.productVariant.delete({ where: { productId_key: { productId, key: row.key } } });
      }
    }
    const storedKeys = new Set(stored.map((row) => row.key));
    for (const [index, variant] of after.entries()) {
      const data = { name: variant.name, style: variant.style, sortOrder: (index + 1) * 10 };
      if (storedKeys.has(variant.key)) {
        await tx.productVariant.update({
          where: { productId_key: { productId, key: variant.key } },
          data,
        });
      } else {
        await tx.productVariant.create({ data: { productId, key: variant.key, ...data } });
      }
    }
    const removed = before.filter((variant) => !afterKeys.has(variant.key)).map((v) => v.key);
    if (removed.length > 0) {
      await tx.productImage.updateMany({
        where: { productId, variant: { in: removed } },
        // The photos stay, on the product's first template.
        data: { variant: after[0]?.key ?? null },
      });
    }
    await logAdminAction(tx, {
      actorId,
      action: "product.update",
      resource: "Product",
      resourceId: productId,
      changes:
        Object.keys(changes).length > 0
          ? changes
          : { variants: { from: describeVariants(before), to: describeVariants(after) } },
    });
    return { productId };
  });
}

// ─── Product page sections ──────────────────────────────────────────────────

const sectionErrors = copy.catalogue.productSections.errors;

/** One section as typed in the Sections form; `id` is null for a new one. */
export type SectionInput = { id: number | null; label: string; body: string };

const sectionRowSchema = z.object({
  id: z.union([z.literal("").transform(() => null), z.coerce.number().int().positive()]),
  label: z
    .string()
    .trim()
    .min(1, sectionErrors.label(MAX_SECTION_LABEL))
    .max(MAX_SECTION_LABEL, sectionErrors.label(MAX_SECTION_LABEL)),
  // Line breaks are kept; only trailing spaces and blank lines at the ends go.
  body: z.preprocess(
    (value) => (typeof value === "string" ? value.replace(/\r\n/g, "\n") : value),
    z
      .string()
      .trim()
      .min(1, sectionErrors.body(MAX_SECTION_BODY))
      .max(MAX_SECTION_BODY, sectionErrors.body(MAX_SECTION_BODY)),
  ),
});

/**
 * Reads the Sections form: one "sectionId", "sectionLabel" and "sectionBody"
 * per row, in order (0 to MAX_PRODUCT_SECTIONS rows). Field errors are keyed
 * "sectionLabel-<index>" / "sectionBody-<index>"; "sections" is for the list.
 */
export function parseSectionsForm(
  getAll: (field: string) => unknown[],
): { ok: true; sections: SectionInput[] } | { ok: false; fieldErrors: Record<string, string> } {
  const ids = getAll("sectionId");
  const labels = getAll("sectionLabel");
  const bodies = getAll("sectionBody");
  if (
    ids.length !== labels.length ||
    ids.length !== bodies.length ||
    ids.length > MAX_PRODUCT_SECTIONS
  ) {
    return { ok: false, fieldErrors: { sections: sectionErrors.count(MAX_PRODUCT_SECTIONS) } };
  }
  const sections: SectionInput[] = [];
  const fieldErrors: Record<string, string> = {};
  ids.forEach((id, index) => {
    const parsed = sectionRowSchema.safeParse({ id, label: labels[index], body: bodies[index] });
    if (parsed.success) {
      sections.push(parsed.data);
      return;
    }
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "id") fieldErrors.sections = sectionErrors.stale;
      else fieldErrors[`${key === "body" ? "sectionBody" : "sectionLabel"}-${index}`] ??= issue.message;
    }
  });
  const savedIds = sections.map((section) => section.id).filter((id) => id !== null);
  if (new Set(savedIds).size !== savedIds.length) fieldErrors.sections = sectionErrors.stale;
  return Object.keys(fieldErrors).length > 0 ? { ok: false, fieldErrors } : { ok: true, sections };
}

const describeSections = (sections: { label: string; body: string }[]) =>
  sections.map((section) => `${section.label} (${section.body.length} chars)`).join(", ") || "none";

/**
 * Sets a product's extra page sections: edits, order, new ones and removed
 * ones, all at once. Null when the product doesn't exist; "stale" when a kept
 * id isn't one of this product's sections (changed elsewhere).
 */
export async function saveProductSections(
  productId: number,
  input: SectionInput[],
  actorId: string,
): Promise<{ productId: number } | { error: "stale" } | null> {
  return db.$transaction(async (tx) => {
    if (!(await lockProduct(tx, productId))) return null;
    const before = await tx.productSection.findMany({
      where: { productId },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, label: true, body: true },
    });
    const beforeIds = new Set(before.map((section) => section.id));
    if (input.some((section) => section.id !== null && !beforeIds.has(section.id))) {
      return { error: "stale" as const };
    }
    const sameContent =
      before.length === input.length &&
      before.every(
        (section, index) =>
          section.id === input[index]?.id &&
          section.label === input[index]?.label &&
          section.body === input[index]?.body,
      );
    if (sameContent) return { productId };

    // Row by row, by id: a range delete takes gap locks in MySQL.
    const keptIds = new Set(input.map((section) => section.id));
    for (const section of before) {
      if (!keptIds.has(section.id)) await tx.productSection.delete({ where: { id: section.id } });
    }
    for (const [index, section] of input.entries()) {
      const data = { label: section.label, body: section.body, sortOrder: (index + 1) * 10 };
      if (section.id === null) await tx.productSection.create({ data: { productId, ...data } });
      else await tx.productSection.update({ where: { id: section.id }, data });
    }
    await logAdminAction(tx, {
      actorId,
      action: "product.update",
      resource: "Product",
      resourceId: productId,
      changes: { sections: { from: describeSections(before), to: describeSections(input) } },
    });
    return { productId };
  });
}
