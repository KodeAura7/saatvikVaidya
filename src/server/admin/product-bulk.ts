import "server-only";
import { z } from "zod";
import { productBulk as copy } from "@/content/product-bulk";
import { gstRates, medicineTypes, productSystems } from "@/lib/catalogue";
import { MAX_BRAND_MIN_QTY, MAX_BRAND_UNIT_PRICE_PAISE, defaultBrandMaxMrpPaise } from "@/lib/brand";
import { rupeesToPaise } from "@/lib/format";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { diffFields, logAdminAction } from "./audit";
import { deleteProduct, type ProductLine } from "./catalogue";

// Bulk changes to the products ticked on the admin catalogue list: update the
// same fields on all of them, or delete them. Each product is changed in its
// own transaction with its own audit entry, so one that can't be changed
// (price out of range, delete blocked) doesn't stop the others. Callers check
// the admin session first.

export const BULK_MAX_IDS = 200;
/** ₹10,00,000, as in the product form. */
const MAX_PAISE = 100_000_000;

const errors = copy.errors;
const blank = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blank, schema.optional());

export const bulkIdsSchema = z.array(z.coerce.number().int().positive().max(2_147_483_647)).min(1, errors.none).max(BULK_MAX_IDS, errors.tooMany);

const yesNo = z.enum(["yes", "no"]).transform((value) => value === "yes");
const id = z.coerce.number().int().positive();

const changesSchema = z.object({
  active: optional(yesNo),
  featured: optional(yesNo),
  brandId: optional(id),
  formId: optional(id),
  system: optional(z.enum(productSystems)),
  medicineType: optional(z.enum(medicineTypes)),
  gstRate: optional(z.coerce.number().refine((rate) => (gstRates as readonly number[]).includes(rate), errors.gstRate)),
  moq: optional(z.coerce.number().int().min(1, errors.moq).max(10_000, errors.moq)),
  pricePercent: optional(z.coerce.number().min(-90, errors.percent).max(500, errors.percent).refine((n) => n !== 0, errors.percent)),
  brandMinQty: optional(z.coerce.number().int().min(1, errors.brandMinQty).max(MAX_BRAND_MIN_QTY, errors.brandMinQty)),
  brandUnitPrice: optional(
    z.string().transform((text, ctx) => {
      const paise = rupeesToPaise(text);
      if (paise === null || paise <= 0 || paise > MAX_BRAND_UNIT_PRICE_PAISE) {
        ctx.addIssue({ code: "custom", message: errors.brandUnitPrice });
        return z.NEVER;
      }
      return paise;
    }),
  ),
  brandUnitLabel: optional(z.string().trim().min(1, errors.brandUnitLabel).max(30, errors.brandUnitLabel)),
});

export type BulkChanges = z.output<typeof changesSchema>;

/** Fields only Build Your Brand products have; Top brands ignores them. */
const BRAND_LINE_ONLY = ["brandMinQty", "brandUnitPrice", "brandUnitLabel"] as const;
/** Build Your Brand products show no brand column, so the brand isn't changed in bulk there. */
const TOP_LINE_ONLY = ["brandId"] as const;

/** Reads the update panel's fields. Blank fields are left as they are. */
export function parseBulkChanges(values: Record<string, string>, line: ProductLine) {
  const parsed = changesSchema.safeParse(values);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? errors.generic };
  const changes: BulkChanges = { ...parsed.data };
  for (const key of line === "brand" ? TOP_LINE_ONLY : BRAND_LINE_ONLY) delete changes[key];
  if (Object.values(changes).every((value) => value === undefined)) return { ok: false as const, error: errors.nothing };
  return { ok: true as const, changes };
}

export type BulkResult = { updated: number; skipped: number };

/** Applies the changes to each product in the list's line. Products outside it are left alone. */
export async function bulkUpdateProducts(
  ids: number[],
  changes: BulkChanges,
  line: ProductLine,
  actorId: string,
): Promise<{ ok: true; result: BulkResult } | { ok: false; error: string }> {
  if (changes.brandId !== undefined && !(await db.brand.findUnique({ where: { id: changes.brandId }, select: { id: true } }))) {
    return { ok: false, error: errors.brand };
  }
  if (changes.formId !== undefined && !(await db.category.findFirst({ where: { id: changes.formId, kind: "FORM" }, select: { id: true } }))) {
    return { ok: false, error: errors.form };
  }
  let updated = 0;
  let skipped = 0;
  for (const productId of [...new Set(ids)]) {
    const done = await db.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: productId, brandEligible: line === "brand" },
        include: { bulkTiers: true, brandTiers: true },
      });
      if (!product) return false;
      const data: Prisma.ProductUncheckedUpdateInput = {};
      for (const key of ["active", "featured", "brandId", "formId", "system", "medicineType", "gstRate", "moq"] as const) {
        if (changes[key] !== undefined) Object.assign(data, { [key]: changes[key] });
      }
      let tiers: { id: number; pricePaise: number }[] = [];
      if (changes.pricePercent !== undefined) {
        const scale = (paise: number) => Math.round(paise * (1 + changes.pricePercent! / 100));
        const mrp = scale(product.mrpPaise);
        const professional = Math.min(scale(product.professionalPricePaise), mrp);
        if (mrp <= 0 || mrp > MAX_PAISE || professional <= 0) return false;
        data.mrpPaise = mrp;
        data.professionalPricePaise = professional;
        tiers = product.bulkTiers.map((tier) => ({ id: tier.id, pricePaise: Math.max(1, scale(tier.pricePaise)) }));
      }
      if (line === "brand") {
        if (changes.brandMinQty !== undefined) data.brandMinQty = changes.brandMinQty;
        if (changes.brandUnitLabel !== undefined) data.brandUnitLabel = changes.brandUnitLabel;
        if (changes.brandUnitPrice !== undefined) {
          data.brandUnitPricePaise = changes.brandUnitPrice;
          // A highest MRP below the new price would be invalid: back to the default.
          if (product.brandMaxMrpPaise !== null && product.brandMaxMrpPaise < changes.brandUnitPrice) {
            data.brandMaxMrpPaise = defaultBrandMaxMrpPaise(changes.brandUnitPrice);
          }
        }
      }
      const before: Record<string, unknown> = { ...product };
      const changed = diffFields(before, data as Record<string, unknown>);
      if (Object.keys(changed).length === 0 && tiers.length === 0) return true;
      await tx.product.update({ where: { id: productId }, data });
      for (const tier of tiers) {
        await tx.bulkPriceTier.update({ where: { id: tier.id }, data: { pricePaise: tier.pricePaise } });
      }
      await logAdminAction(tx, {
        actorId,
        action: "product.update",
        resource: "Product",
        resourceId: productId,
        changes: changed,
      });
      return true;
    });
    if (done) updated += 1;
    else skipped += 1;
  }
  return { ok: true, result: { updated, skipped } };
}

export type BulkDeleteResult = { deleted: number; blocked: number };

/** Deletes each product (refused ones, e.g. held by an order in progress, are counted). */
export async function bulkDeleteProducts(ids: number[], line: ProductLine, actorId: string): Promise<BulkDeleteResult> {
  const inLine = await db.product.findMany({
    where: { id: { in: ids }, brandEligible: line === "brand" },
    select: { id: true },
  });
  let deleted = 0;
  let blocked = 0;
  for (const { id: productId } of inLine) {
    const result = await deleteProduct(productId, actorId);
    if (result?.ok) deleted += 1;
    else if (result) blocked += 1;
  }
  return { deleted, blocked };
}
