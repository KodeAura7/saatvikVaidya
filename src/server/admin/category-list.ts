import "server-only";
import { z } from "zod";
import { sortField, sortRows, type Sort } from "@/lib/admin-sort";
import { db } from "@/server/db";
import { diffFields, logAdminAction } from "./audit";
import { contentKey, sortOrder } from "./form";
import { ADMIN_PRODUCTS_PAGE_SIZE, ADMIN_PRODUCTS_PAGE_SIZES } from "./catalogue";

// The Categories list in /admin/content/categories: search, filters, sorting,
// choosable columns and paging, like the catalogue list. The whole list is
// small, so it is read once and worked on in memory. Callers check the admin
// session first.

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** A multi-select filter in the URL: `status=active,hidden` (or repeated). */
const many = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .filter((v): v is string => typeof v === "string")
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
const manyOf = <T extends string>(allowed: readonly T[]) =>
  z
    .unknown()
    .optional()
    .transform((raw): T[] => [...new Set(many(raw).filter((v): v is T => (allowed as readonly string[]).includes(v)))]);

export const CATEGORY_SORTS = ["order", "name", "key", "items", "updated"] as const;
export const CATEGORY_SORT_DEFAULT: Sort<(typeof CATEGORY_SORTS)[number]> = { key: "order", dir: "asc" };

export const categoryFiltersSchema = z.object({
  q: z.preprocess(first, z.string().trim().max(100).optional()).catch(undefined),
  status: manyOf(["active", "hidden"] as const),
  kind: manyOf(["FORM", "PRACTICE_AREA"] as const),
  /** Where a product form is listed: the Top Brands or the Build Your Brand rail. */
  shownOn: manyOf(["top", "brand"] as const),
  perPage: z
    .preprocess(
      first,
      z.coerce.number().refine((n): n is (typeof ADMIN_PRODUCTS_PAGE_SIZES)[number] => (ADMIN_PRODUCTS_PAGE_SIZES as readonly number[]).includes(n)),
    )
    .catch(ADMIN_PRODUCTS_PAGE_SIZE),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000)).catch(1),
  sort: sortField(CATEGORY_SORTS, CATEGORY_SORT_DEFAULT),
});
export type CategoryFilters = z.infer<typeof categoryFiltersSchema>;

/**
 * The columns of the categories table the admin can show or hide (the name
 * and the row buttons are always there). The URL keeps the visible ones as
 * `cols=name,key,items`; no `cols` means the defaults.
 */
export const CATEGORY_COLUMNS = ["name", "key", "kind", "items", "topBrands", "buildBrand", "status", "order", "updated"] as const;
export type CategoryColumn = (typeof CATEGORY_COLUMNS)[number];
export const CATEGORY_COLUMN_DEFAULTS: readonly CategoryColumn[] = ["name", "key", "kind", "items", "status", "order"];

export function parseCategoryColumns(raw: unknown): CategoryColumn[] {
  if (raw === undefined) return [...CATEGORY_COLUMN_DEFAULTS];
  const list = [...new Set(many(raw))].filter((c): c is CategoryColumn => (CATEGORY_COLUMNS as readonly string[]).includes(c));
  if (!list.includes("name")) list.unshift("name");
  return list;
}

export type CategoryRow = {
  id: number;
  key: string;
  kind: "FORM" | "PRACTICE_AREA";
  name: string;
  active: boolean;
  sortOrder: number;
  showInTopBrands: boolean;
  showInBuildBrand: boolean;
  updatedAt: Date;
  /** Products in this form, or in this practice area. */
  items: number;
};

export async function listAdminCategories(filters: CategoryFilters) {
  const rows = await db.category.findMany({
    select: {
      id: true,
      key: true,
      kind: true,
      name: true,
      active: true,
      sortOrder: true,
      showInTopBrands: true,
      showInBuildBrand: true,
      updatedAt: true,
      _count: { select: { formProducts: true, areaProducts: true } },
    },
  });
  const needle = filters.q?.toLowerCase();
  const all: CategoryRow[] = rows.map(({ _count, ...row }) => ({
    ...row,
    items: row.kind === "FORM" ? _count.formProducts : _count.areaProducts,
  }));
  const matching = all.filter((row) => {
    // Picking both values (or none) is the same as no filter.
    if (filters.status.length === 1 && row.active !== (filters.status[0] === "active")) return false;
    if (filters.kind.length > 0 && !filters.kind.includes(row.kind)) return false;
    if (
      filters.shownOn.length > 0 &&
      !(row.kind === "FORM" && ((filters.shownOn.includes("top") && row.showInTopBrands) || (filters.shownOn.includes("brand") && row.showInBuildBrand)))
    ) {
      return false;
    }
    return !needle || `${row.name} ${row.key}`.toLowerCase().includes(needle);
  });
  const sorted = sortRows(matching, filters.sort, (row, key) => {
    switch (key) {
      case "name":
        return row.name;
      case "key":
        return row.key;
      case "items":
        return row.items;
      case "updated":
        return row.updatedAt;
      default:
        return row.sortOrder;
    }
  });
  // The default order breaks ties by id, like the other lists.
  const ordered =
    filters.sort.key === "order"
      ? [...sorted].sort((a, b) => (a.sortOrder - b.sortOrder || a.id - b.id) * (filters.sort.dir === "asc" ? 1 : -1))
      : sorted;
  const total = ordered.length;
  const pageCount = Math.max(1, Math.ceil(total / filters.perPage));
  const page = Math.min(filters.page, pageCount);
  return {
    categories: ordered.slice((page - 1) * filters.perPage, page * filters.perPage),
    total,
    page,
    pageCount,
  };
}

// ─── Bulk changes ───────────────────────────────────────────────────────────

export const CATEGORY_BULK_MAX_IDS = 200;

export const categoryBulkIdsSchema = z
  .array(z.coerce.number().int().positive().max(2_147_483_647))
  .min(1)
  .max(CATEGORY_BULK_MAX_IDS);

/** Shows or hides the ticked categories; each change is audited. Returns how many changed. */
export async function bulkSetCategoriesActive(ids: number[], active: boolean, actorId: string): Promise<number> {
  let changed = 0;
  for (const id of ids) {
    const did = await db.$transaction(async (tx) => {
      const existing = await tx.category.findUnique({ where: { id }, select: { active: true } });
      if (!existing || existing.active === active) return false;
      await tx.category.update({ where: { id }, data: { active } });
      await logAdminAction(tx, {
        actorId,
        action: "home.update",
        resource: "Category",
        resourceId: id,
        changes: diffFields({ active: existing.active }, { active }),
      });
      return true;
    });
    if (did) changed += 1;
  }
  return changed;
}

export type CategoryBulkDeleteResult = { deleted: number; blocked: number };

/**
 * Deletes the ticked categories. A product form that still has products can't
 * be deleted (the products need it); those are counted as blocked and left.
 */
export async function bulkDeleteCategories(ids: number[], actorId: string): Promise<CategoryBulkDeleteResult> {
  let deleted = 0;
  let blocked = 0;
  for (const id of ids) {
    const existing = await db.category.findUnique({
      where: { id },
      select: { key: true, kind: true, _count: { select: { formProducts: true } } },
    });
    if (!existing) continue;
    if (existing.kind === "FORM" && existing._count.formProducts > 0) {
      blocked += 1;
      continue;
    }
    try {
      await db.$transaction(async (tx) => {
        await tx.category.delete({ where: { id } });
        await logAdminAction(tx, {
          actorId,
          action: "home.delete",
          resource: "Category",
          resourceId: id,
          changes: diffFields({}, { key: existing.key }),
        });
      });
      deleted += 1;
    } catch {
      // Gained a product between the check and the delete (the database says no).
      blocked += 1;
    }
  }
  return { deleted, blocked };
}

// ─── In-table editing ───────────────────────────────────────────────────────

const rowId = z.number().int().positive().max(2_147_483_647);

/** The cells the table lets the admin edit in place; each row carries only what changed. */
export const categoryInlineRowsSchema = z
  .array(
    z.object({
      id: rowId,
      name: z.string().trim().min(1).max(80).optional(),
      key: contentKey("Invalid key").optional(),
      kind: z.enum(["FORM", "PRACTICE_AREA"]).optional(),
      active: z.boolean().optional(),
      sortOrder: sortOrder("Invalid order").optional(),
      showInTopBrands: z.boolean().optional(),
      showInBuildBrand: z.boolean().optional(),
    }),
  )
  .min(1)
  .max(CATEGORY_BULK_MAX_IDS);
export type CategoryInlineRow = z.infer<typeof categoryInlineRowsSchema>[number];

/** Saves each row's changed cells (own transaction and audit entry); ids that failed (such as a key already taken) come back in `failed`. */
export async function inlineUpdateCategories(rows: CategoryInlineRow[], actorId: string): Promise<{ saved: number[]; failed: number[] }> {
  const saved: number[] = [];
  const failed: number[] = [];
  const seen = new Set<number>();
  for (const { id, ...data } of rows) {
    if (seen.has(id)) continue;
    seen.add(id);
    try {
      const ok = await db.$transaction(async (tx) => {
        const existing = await tx.category.findUnique({ where: { id }, include: { _count: { select: { formProducts: true } } } });
        if (!existing) return false;
        const kind = data.kind ?? existing.kind;
        // A product form that products use can't become a practice area (they need a form).
        if (kind !== existing.kind && existing.kind === "FORM" && existing._count.formProducts > 0) return false;
        if (kind !== "FORM") {
          // The placement flags only mean something for product forms.
          data.showInTopBrands = false;
          data.showInBuildBrand = false;
        }
        const before = { kind: existing.kind, name: existing.name, key: existing.key, active: existing.active, sortOrder: existing.sortOrder, showInTopBrands: existing.showInTopBrands, showInBuildBrand: existing.showInBuildBrand };
        const changes = diffFields(before, { ...before, ...data });
        if (Object.keys(changes).length === 0) return true;
        // A practice area turned into a product form no longer tags products.
        const detach = kind === "FORM" && existing.kind !== "FORM" ? { areaProducts: { set: [] } } : {};
        await tx.category.update({ where: { id }, data: { ...data, ...detach } });
        await logAdminAction(tx, { actorId, action: "home.update", resource: "Category", resourceId: id, changes });
        return true;
      });
      (ok ? saved : failed).push(id);
    } catch {
      // A key another category already uses (the database says no).
      failed.push(id);
    }
  }
  return { saved, failed };
}

// ─── Items attached to one category ─────────────────────────────────────────

export const CATEGORY_ITEMS_SHOWN = 50;

export type CategoryItem = { id: number; name: string; active: boolean; line: "top" | "brand" };

/** The products in a product form, or in a practice area (the first few, plus the full count). Callers check the admin session first. */
export async function listCategoryItems(id: number): Promise<{ kind: "FORM" | "PRACTICE_AREA"; total: number; items: CategoryItem[] } | null> {
  const category = await db.category.findUnique({ where: { id }, select: { kind: true } });
  if (!category) return null;
  const where = category.kind === "FORM" ? { formId: id } : { practiceAreas: { some: { id } } };
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      select: { id: true, name: true, active: true, brandEligible: true },
      orderBy: { name: "asc" },
      take: CATEGORY_ITEMS_SHOWN,
    }),
  ]);
  return {
    kind: category.kind,
    total,
    items: rows.map((r) => ({ id: r.id, name: r.name, active: r.active, line: r.brandEligible ? "brand" : "top" })),
  };
}
