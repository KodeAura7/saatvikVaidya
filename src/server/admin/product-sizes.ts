import "server-only";
import { z } from "zod";
import { admin as copy } from "@/content/admin";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_BRAND_MIN_QTY, MAX_BRAND_UNIT_PRICE_PAISE, defaultBrandMaxMrpPaise } from "@/lib/brand";
import { MAX_NEW_SIZES, slugify } from "@/lib/catalogue";
import { rupeesToPaise } from "@/lib/format";
import { db } from "@/server/db";
import { ensureProductItem } from "@/server/inventory/engine";
import { createdFields, logAdminAction } from "./audit";
import { fieldErrorsOf, requiredText } from "./form";

// Product sizes in the admin (the Sizes panel on /admin/catalogue/[id]/edit):
// one medicine in several packs. Each size is its own product row; a size
// points at the group's main product through Product.sizeOfId, and the main
// product's sizeOfId is null (src/server/catalogue/sizes.ts reads them for
// the site). Callers check the admin session and pass the admin's id.

const errors = copy.catalogue.sizes.errors;

/** ₹10,00,000, as the product form. */
const MAX_PAISE = 100_000_000;

/** The `?notice=` the size actions redirect back with. */
export const sizeNotices = [
  "size-added",
  "size-linked",
  "size-unlinked",
  "size-main",
  "size-stale",
  "size-partial",
] as const;
export type SizeNotice = (typeof sizeNotices)[number];

export type AdminSize = {
  id: number;
  slug: string;
  packSize: string;
  mrpPaise: number;
  professionalPricePaise: number;
  brandUnitPricePaise: number | null;
  brandMinQty: number | null;
  active: boolean;
  main: boolean;
  /** Shop stock of this size (Inventory): units available, or null when no stock item exists yet. */
  stock: { available: number; madeToOrder: boolean } | null;
};

export type AdminSizes = {
  /** The group's sizes, smallest MRP first; just this product when it has one size. */
  sizes: AdminSize[];
  /** Products that can be linked in: not in any size group yet. */
  linkable: { id: number; name: string; packSize: string }[];
  /** Whether the group is open for branded orders (the add form asks for brand terms). */
  brandEligible: boolean;
};

/** The main product's id of a product's group (itself when it is the main one). */
async function groupMainId(client: Prisma.TransactionClient, productId: number): Promise<number | null> {
  const row = await client.product.findUnique({ where: { id: productId }, select: { id: true, sizeOfId: true } });
  return row ? (row.sizeOfId ?? row.id) : null;
}

const sizeSelect = {
  id: true,
  slug: true,
  packSize: true,
  mrpPaise: true,
  professionalPricePaise: true,
  brandUnitPricePaise: true,
  brandMinQty: true,
  active: true,
  sizeOfId: true,
  stockItem: { select: { onHand: true, reserved: true, madeToOrder: true } },
} satisfies Prisma.ProductSelect;

async function groupMembers(client: Prisma.TransactionClient, mainId: number) {
  return client.product.findMany({
    where: { OR: [{ id: mainId }, { sizeOfId: mainId }] },
    orderBy: [{ mrpPaise: "asc" }, { id: "asc" }],
    select: sizeSelect,
  });
}

/** The Sizes panel's data, or null when the product doesn't exist. */
export async function readAdminSizes(productId: number): Promise<AdminSizes | null> {
  const mainId = await groupMainId(db, productId);
  if (mainId === null) return null;
  const [members, main, linkable] = await Promise.all([
    groupMembers(db, mainId),
    db.product.findUnique({ where: { id: mainId }, select: { brandEligible: true } }),
    db.product.findMany({
      where: { sizeOfId: null, sizes: { none: {} }, id: { not: mainId } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true, packSize: true },
    }),
  ]);
  return {
    sizes: members.map(({ sizeOfId, stockItem, ...member }) => ({
      ...member,
      main: sizeOfId === null,
      stock: stockItem
        ? { available: Math.max(0, stockItem.onHand - stockItem.reserved), madeToOrder: stockItem.madeToOrder }
        : null,
    })),
    linkable,
    brandEligible: main?.brandEligible ?? false,
  };
}

// ─── Add a size ─────────────────────────────────────────────────────────────

function rupees(message: string, max = MAX_PAISE) {
  return z.string({ error: message }).transform((text, ctx) => {
    const paise = rupeesToPaise(text);
    if (paise === null || paise <= 0 || paise > max) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return paise;
  });
}

const addSizeSchema = z
  .object({
    packSize: requiredText(60, errors.packSize),
    mrp: rupees(errors.mrp),
    professional: rupees(errors.professional),
    brandPrice: z.string().optional(),
    brandMinQty: z.string().optional(),
  })
  .refine((input) => input.professional <= input.mrp, {
    path: ["professional"],
    message: errors.professional,
  });

export type AddSizeInput = {
  packSize: string;
  mrpPaise: number;
  professionalPricePaise: number;
  /** Required when the group is open for branded orders. */
  brand: { unitPricePaise: number; minQty: number } | null;
};

export type ParseResult<T> = { ok: true; data: T } | { ok: false; fieldErrors: Record<string, string> };

/** The "Add a size" form; brand terms are checked only when `brandEligible`. */
export function parseAddSizeForm(
  values: Record<string, string>,
  brandEligible: boolean,
): ParseResult<AddSizeInput> {
  const parsed = addSizeSchema.safeParse(values);
  const fieldErrors = parsed.success ? {} : fieldErrorsOf(parsed.error);
  let brand: AddSizeInput["brand"] = null;
  if (brandEligible) {
    const price = rupeesToPaise(values.brandPrice ?? "");
    const min = Number((values.brandMinQty ?? "").trim());
    if (price === null || price <= 0 || price > MAX_BRAND_UNIT_PRICE_PAISE) {
      fieldErrors.brandPrice = errors.brandPrice;
    }
    if (!Number.isInteger(min) || min < 1 || min > MAX_BRAND_MIN_QTY) {
      fieldErrors.brandMinQty = errors.brandMinQty;
    }
    if (price !== null && Number.isInteger(min)) brand = { unitPricePaise: price, minQty: min };
  }
  if (!parsed.success || Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: {
      packSize: parsed.data.packSize,
      mrpPaise: parsed.data.mrp,
      professionalPricePaise: parsed.data.professional,
      brand,
    },
  };
}

const samePack = (a: string, b: string) =>
  a.replace(/\s+/g, "").toLowerCase() === b.replace(/\s+/g, "").toLowerCase();

const newSizeFields = ["packSize", "mrp", "professional", "brandPrice", "brandMinQty"] as const;

/**
 * The "Other sizes" rows of the "Add a product" form (`sizes.<n>.<field>`).
 * Empty rows are skipped; each other row is checked like "Add a size", and
 * no two packs (with the main pack) may be the same. Errors come back under
 * the row's field names.
 */
export function parseNewProductSizes(
  values: Record<string, string>,
  mainPackSize: string,
  brandEligible: boolean,
): ParseResult<AddSizeInput[]> {
  const indexes = new Set<number>();
  for (const key of Object.keys(values)) {
    const match = /^sizes\.(\d{1,2})\.(\w+)$/.exec(key);
    if (match && Number(match[1]) < MAX_NEW_SIZES) indexes.add(Number(match[1]));
  }
  const sizes: AddSizeInput[] = [];
  const fieldErrors: Record<string, string> = {};
  const packs = [mainPackSize];
  for (const index of [...indexes].sort((a, b) => a - b)) {
    const row: Record<string, string> = {};
    for (const field of newSizeFields) row[field] = (values[`sizes.${index}.${field}`] ?? "").trim();
    if (Object.values(row).every((value) => value === "")) continue;
    const parsed = parseAddSizeForm(row, brandEligible);
    if (!parsed.ok) {
      for (const [field, message] of Object.entries(parsed.fieldErrors)) {
        fieldErrors[`sizes.${index}.${field}`] = message;
      }
      continue;
    }
    if (packs.some((pack) => samePack(pack, parsed.data.packSize))) {
      fieldErrors[`sizes.${index}.packSize`] = errors.packTaken;
      continue;
    }
    packs.push(parsed.data.packSize);
    sizes.push(parsed.data);
  }
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, data: sizes };
}

async function freeSlug(tx: Prisma.TransactionClient, base: string): Promise<string> {
  const root = (base || "product").slice(0, 110).replace(/-+$/, "");
  for (let n = 1; n < 100; n += 1) {
    const slug = n === 1 ? root : `${root}-${n}`;
    if (!(await tx.product.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
  throw new Error("No free slug for the new size");
}

export type SizeResult =
  | { ok: true; id: number }
  | { ok: false; fieldErrors?: Record<string, string>; message?: string };

/**
 * Adds a size to a product's group: a copy of the main product (name,
 * descriptions, form, areas, GST and HSN, label spec and variants, page
 * sections) with the new pack size and prices, and its own stock item.
 * Photos, bulk tiers and stock aren't copied: they differ per pack.
 */
export async function addProductSize(
  productId: number,
  input: AddSizeInput,
  actorId: string,
): Promise<SizeResult | null> {
  return db.$transaction(async (tx): Promise<SizeResult | null> => {
    const mainId = await groupMainId(tx, productId);
    if (mainId === null) return null;
    const main = await tx.product.findUnique({
      where: { id: mainId },
      include: {
        practiceAreas: { select: { id: true } },
        variants: { select: { key: true, name: true, style: true, sortOrder: true } },
        sections: { select: { label: true, body: true, sortOrder: true } },
      },
    });
    if (!main) return null;
    const members = await groupMembers(tx, mainId);
    if (members.some((member) => samePack(member.packSize, input.packSize))) {
      return { ok: false as const, fieldErrors: { packSize: errors.packTaken } };
    }
    if (main.brandEligible && !input.brand) {
      return { ok: false as const, fieldErrors: { brandPrice: errors.brandPrice } };
    }
    const brand = main.brandEligible ? input.brand : null;
    const slug = await freeSlug(tx, slugify(`${main.name} ${input.packSize}`));
    const created = await tx.product.create({
      data: {
        slug,
        name: main.name,
        brandId: main.brandId,
        formId: main.formId,
        description: main.description,
        ingredients: main.ingredients,
        dosage: main.dosage,
        packSize: input.packSize,
        mrpPaise: input.mrpPaise,
        professionalPricePaise: input.professionalPricePaise,
        gstRate: main.gstRate,
        hsnCode: main.hsnCode,
        moq: main.moq,
        active: main.active,
        sortOrder: main.sortOrder,
        isSample: main.isSample,
        brandEligible: main.brandEligible,
        brandMinQty: brand?.minQty ?? null,
        brandUnitPricePaise: brand?.unitPricePaise ?? null,
        brandMaxMrpPaise: brand ? defaultBrandMaxMrpPaise(brand.unitPricePaise) : null,
        brandUnitLabel: main.brandUnitLabel,
        labelSpecId: main.labelSpecId,
        sizeOfId: mainId,
        practiceAreas: { connect: main.practiceAreas },
        variants: { create: main.variants },
        sections: { create: main.sections },
      },
      select: { id: true, name: true },
    });
    await ensureProductItem(tx, created);
    await logAdminAction(tx, {
      actorId,
      action: "product.size.add",
      resource: "Product",
      resourceId: created.id,
      changes: createdFields({
        sizeOf: mainId,
        packSize: input.packSize,
        mrpPaise: input.mrpPaise,
        professionalPricePaise: input.professionalPricePaise,
        brandUnitPricePaise: brand?.unitPricePaise ?? null,
        brandMinQty: brand?.minQty ?? null,
      }),
    });
    return { ok: true as const, id: created.id };
  });
}

// ─── Link, unlink, main ─────────────────────────────────────────────────────

/** Links a product with no sizes of its own into `productId`'s group. */
export async function linkProductSize(
  productId: number,
  otherId: number,
  actorId: string,
): Promise<SizeResult | null> {
  return db.$transaction(async (tx) => {
    const mainId = await groupMainId(tx, productId);
    if (mainId === null) return null;
    const other = await tx.product.findUnique({
      where: { id: otherId },
      select: { id: true, packSize: true, sizeOfId: true, _count: { select: { sizes: true } } },
    });
    if (!other || other.id === mainId || other.sizeOfId !== null || other._count.sizes > 0) {
      return { ok: false as const, fieldErrors: { sizeId: errors.link } };
    }
    const members = await groupMembers(tx, mainId);
    if (members.some((member) => samePack(member.packSize, other.packSize))) {
      return { ok: false as const, fieldErrors: { sizeId: errors.packTaken } };
    }
    await tx.product.update({ where: { id: other.id }, data: { sizeOfId: mainId } });
    await logAdminAction(tx, {
      actorId,
      action: "product.size.link",
      resource: "Product",
      resourceId: other.id,
      changes: { sizeOf: { from: null, to: mainId } },
    });
    return { ok: true as const, id: other.id };
  });
}

/**
 * Takes a size out of its group: it becomes a product of its own. When it
 * was the main size, the next size (smallest MRP) becomes the main one.
 */
export async function unlinkProductSize(sizeId: number, actorId: string): Promise<SizeResult | null> {
  return db.$transaction(async (tx) => {
    const mainId = await groupMainId(tx, sizeId);
    if (mainId === null) return null;
    const members = await groupMembers(tx, mainId);
    if (members.length < 2) return { ok: false as const, message: errors.stale };
    const rest = members.filter((member) => member.id !== sizeId);
    const newMain = mainId === sizeId ? rest[0]!.id : mainId;
    await tx.product.update({ where: { id: sizeId }, data: { sizeOfId: null } });
    if (newMain !== mainId) {
      await tx.product.update({ where: { id: newMain }, data: { sizeOfId: null } });
      await tx.product.updateMany({
        where: { id: { in: rest.map((member) => member.id).filter((id) => id !== newMain) } },
        data: { sizeOfId: newMain },
      });
    }
    await logAdminAction(tx, {
      actorId,
      action: "product.size.unlink",
      resource: "Product",
      resourceId: sizeId,
      changes: { sizeOf: { from: mainId === sizeId ? null : mainId, to: null } },
    });
    return { ok: true as const, id: sizeId };
  });
}

/** Makes a size the group's main one (the size listing cards show). */
export async function makeMainSize(sizeId: number, actorId: string): Promise<SizeResult | null> {
  return db.$transaction(async (tx) => {
    const mainId = await groupMainId(tx, sizeId);
    if (mainId === null) return null;
    if (mainId === sizeId) return { ok: true as const, id: sizeId };
    await tx.product.updateMany({
      where: { OR: [{ id: mainId }, { sizeOfId: mainId }], NOT: { id: sizeId } },
      data: { sizeOfId: sizeId },
    });
    await tx.product.update({ where: { id: sizeId }, data: { sizeOfId: null } });
    await logAdminAction(tx, {
      actorId,
      action: "product.size.main",
      resource: "Product",
      resourceId: sizeId,
      changes: { main: { from: mainId, to: sizeId } },
    });
    return { ok: true as const, id: sizeId };
  });
}
