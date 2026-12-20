import "server-only";
import { inventoryTools } from "@/content/inventory-tools";
import { componentTypes, daysToExpiry, type StockUnitKey } from "@/lib/inventory";
import { paiseToRupeeInput, rupeesToPaise } from "@/lib/format";
import { parseCsv } from "@/server/brand/import";
import { db } from "@/server/db";
import { StockError, receiveStock } from "@/server/inventory/engine";
import { diffFields, logAdminAction } from "./audit";
import { MAX_EXPORT_ROWS, toCsv } from "./export";
import { parseDate, type B2cRow, type ComponentRow } from "./inventory";
import { isStockUnit, type InventoryScope } from "./inventory-bulk";

// CSV export and import of the two inventories. The export writes the same
// columns the import reads, so an exported file (edited in a spreadsheet) is a
// ready import file. The import checks every row first and changes nothing
// unless all rows are fine; stock arrives through the stock engine
// (receiveStock), so each receipt is a movement with the admin who did it.
// Callers check the admin session first.

const errors = inventoryTools.import.errors;

export const INVENTORY_IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const INVENTORY_IMPORT_MAX_ROWS = 2000;

// ─── Export ─────────────────────────────────────────────────────────────────

export const B2C_CSV_HEADER = [
  "slug", "name", "packSize", "brand", "onHand", "reserved", "available", "lowThreshold", "purchaseCost", "nextExpiry",
  "receiveQty", "batchNo", "mfgDate", "expiryDate", "reason",
] as const;

export const B2B_CSV_HEADER = [
  "sku", "name", "kind", "unit", "type", "onHand", "reserved", "available", "lowThreshold", "madeToOrder", "active",
  "receiveQty", "reason",
] as const;

const day = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : "");
const yn = (value: boolean) => (value ? "yes" : "no");

export function b2cCsv(rows: readonly B2cRow[]): string {
  return toCsv(
    B2C_CSV_HEADER,
    rows.slice(0, MAX_EXPORT_ROWS).map((row) => [
      row.slug, row.name, row.packSize, row.brandName, row.onHand, row.reserved, row.sellable, row.lowThreshold,
      row.purchaseCostPaise === null ? "" : paiseToRupeeInput(row.purchaseCostPaise), day(row.nearestExpiry),
      "", "", "", "", "",
    ]),
  );
}

export function b2bCsv(rows: readonly ComponentRow[]): string {
  return toCsv(
    B2B_CSV_HEADER,
    rows.slice(0, MAX_EXPORT_ROWS).map((row) => [
      row.sku, row.name, row.kind, row.unit, row.componentType ?? (row.kind === "base" ? "base" : "other"), row.onHand,
      row.reserved, row.available, row.lowThreshold, yn(row.madeToOrder), yn(row.active), "", "",
    ]),
  );
}

/** Writes the export to the admin log; the caller sends the file. */
export async function logInventoryExport(scope: InventoryScope, rows: number, actorId: string) {
  await db.$transaction((tx) =>
    logAdminAction(tx, {
      actorId,
      action: "export.inventory",
      resource: "StockItem",
      resourceId: scope,
      changes: { rows: { from: null, to: rows } },
    }),
  );
}

export const inventoryCsvName = (scope: InventoryScope) =>
  `inventory-${scope === "b2c" ? "top-brands" : "build-your-brand"}-${new Date().toISOString().slice(0, 10)}.csv`;

// ─── Import ─────────────────────────────────────────────────────────────────

export type InventoryRowCheck = {
  /** The row's number in the file (the heading is row 1). */
  line: number;
  label: string;
  action: "update" | "create" | "unchanged";
  /** Short notes on what changes, e.g. "alert level 10", "receive 24". */
  notes: string[];
  error: string | null;
};

export type InventoryImportResult =
  | { ok: true; checks: InventoryRowCheck[]; applied: { updated: number; created: number } | null }
  | { ok: false; error: string };

const norm = (value: string) => value.toLowerCase().replace(/[\s_-]/g, "");

/** Heading names, written without spaces or dashes, mapped to our field names. */
const ALIASES: Record<string, string> = {
  slug: "slug",
  sku: "sku",
  name: "name",
  product: "name",
  kind: "kind",
  unit: "unit",
  type: "type",
  componenttype: "type",
  lowthreshold: "lowThreshold",
  alertlevel: "lowThreshold",
  purchasecost: "purchaseCost",
  cost: "purchaseCost",
  receiveqty: "receiveQty",
  receive: "receiveQty",
  batchno: "batchNo",
  batch: "batchNo",
  mfgdate: "mfgDate",
  expirydate: "expiryDate",
  madetoorder: "madeToOrder",
  active: "active",
  reason: "reason",
};

type Raw = Record<string, string>;

function readTable(text: string): { ok: true; rows: Raw[] } | { ok: false; error: string } {
  if (new TextEncoder().encode(text).byteLength > INVENTORY_IMPORT_MAX_BYTES) return { ok: false, error: errors.tooLarge };
  if (text.includes("\u0000")) return { ok: false, error: errors.encoding };
  const [headers, ...body] = parseCsv(text.replace(/^﻿/, ""));
  if (!headers || body.length === 0) return { ok: false, error: errors.empty };
  if (body.length > INVENTORY_IMPORT_MAX_ROWS) return { ok: false, error: errors.tooMany };
  const fields = headers.map((heading) => ALIASES[norm(heading)]);
  return {
    ok: true,
    rows: body.map((cells) => {
      const row: Raw = {};
      fields.forEach((field, index) => {
        // The first column with a name wins; unknown columns are ignored.
        if (field && row[field] === undefined) row[field] = (cells[index] ?? "").trim();
      });
      return row;
    }),
  };
}

/** yes/no cell: null when blank, undefined when not understood. */
const yesNoOf = (value: string | undefined): boolean | null | undefined => {
  const text = (value ?? "").trim().toLowerCase();
  if (text === "") return null;
  if (["yes", "y", "true", "1"].includes(text)) return true;
  if (["no", "n", "false", "0"].includes(text)) return false;
  return undefined;
};

/** Whole-number cell: null when blank, undefined when invalid or out of range. */
const wholeOf = (value: string | undefined, min: number): number | null | undefined => {
  const text = (value ?? "").replace(/,/g, "").trim();
  if (text === "") return null;
  if (!/^\d{1,10}$/.test(text)) return undefined;
  const number = Number(text);
  return number >= min && number <= 1_000_000_000 ? number : undefined;
};

type Plan = {
  check: InventoryRowCheck;
  /** Makes this row's changes; null when there is nothing to do. */
  apply: ((actorId: string) => Promise<void>) | null;
};

type Common = {
  lowThreshold: number | null;
  purchaseCostPaise: number | null;
  receiveQty: number | null;
  batchNo: string | null;
  mfgDate: Date | null;
  expiryDate: Date | null;
  reason: string | null;
};

/** The cells both inventories share, or the first problem found. */
function readCommon(raw: Raw, finished: boolean): Common | string {
  const lowThreshold = wholeOf(raw.lowThreshold, 0);
  if (lowThreshold === undefined) return errors.threshold;
  let purchaseCostPaise: number | null = null;
  if ((raw.purchaseCost ?? "") !== "") {
    purchaseCostPaise = rupeesToPaise(raw.purchaseCost!);
    if (purchaseCostPaise === null || purchaseCostPaise <= 0) return errors.cost;
  }
  const receiveQty = wholeOf(raw.receiveQty, 1);
  if (receiveQty === undefined) return errors.quantity;
  const mfgDate = parseDate(raw.mfgDate);
  const expiryDate = parseDate(raw.expiryDate);
  if (mfgDate === undefined || expiryDate === undefined) return errors.date;
  if (mfgDate && expiryDate && expiryDate < mfgDate) return errors.expiryBeforeMfg;
  if (finished && receiveQty !== null && expiryDate && daysToExpiry(expiryDate)! < 0) return errors.expired;
  return {
    lowThreshold,
    purchaseCostPaise,
    receiveQty,
    batchNo: (raw.batchNo ?? "").slice(0, 60) || null,
    mfgDate: mfgDate ?? null,
    expiryDate: finished ? (expiryDate ?? null) : null,
    reason: (raw.reason ?? "").slice(0, 300) || null,
  };
}

const notesOf = (common: Common, extra: string[] = []) => [
  ...extra,
  ...(common.lowThreshold !== null ? [`alert level ${common.lowThreshold}`] : []),
  ...(common.purchaseCostPaise !== null ? [`cost ₹${paiseToRupeeInput(common.purchaseCostPaise)}`] : []),
  ...(common.receiveQty !== null ? [`receive ${common.receiveQty}`] : []),
];

async function planB2c(rows: Raw[]): Promise<Plan[]> {
  const slugs = rows.map((row) => row.slug ?? "").filter(Boolean);
  const items = await db.stockItem.findMany({
    where: { kind: "finished", product: { slug: { in: slugs } } },
    select: { id: true, name: true, lowThreshold: true, purchaseCostPaise: true, product: { select: { slug: true } } },
  });
  const bySlug = new Map(items.map((item) => [item.product!.slug, item]));
  const seen = new Set<string>();
  return rows.map((raw, index): Plan => {
    const line = index + 2;
    const slug = (raw.slug ?? "").trim();
    const fail = (error: string): Plan => ({
      check: { line, label: slug || "–", action: "unchanged", notes: [], error },
      apply: null,
    });
    if (!slug) return fail(errors.keyBlank);
    const item = bySlug.get(slug);
    if (!item) return fail(errors.noMatch);
    if (seen.has(slug)) return fail(errors.duplicate);
    seen.add(slug);
    const common = readCommon(raw, true);
    if (typeof common === "string") return fail(common);
    const changed =
      common.receiveQty !== null ||
      (common.lowThreshold !== null && common.lowThreshold !== item.lowThreshold) ||
      (common.purchaseCostPaise !== null && common.purchaseCostPaise !== item.purchaseCostPaise);
    return {
      check: { line, label: item.name, action: changed ? "update" : "unchanged", notes: notesOf(common), error: null },
      apply: changed
        ? async (actorId) => {
            await db.$transaction(async (tx) => {
              const data: Record<string, unknown> = {};
              if (common.lowThreshold !== null) data.lowThreshold = common.lowThreshold;
              // Receiving sets the cost itself, so it is set apart only when nothing arrives.
              if (common.purchaseCostPaise !== null && common.receiveQty === null) data.purchaseCostPaise = common.purchaseCostPaise;
              const changes = diffFields(item as Record<string, unknown>, data);
              if (Object.keys(changes).length > 0) {
                await tx.stockItem.update({ where: { id: item.id }, data });
                await logAdminAction(tx, {
                  actorId,
                  action: "inventory.item.update",
                  resource: "StockItem",
                  resourceId: item.id,
                  changes,
                });
              }
              if (common.receiveQty !== null) {
                await receiveStock(tx, {
                  itemId: item.id,
                  quantity: common.receiveQty,
                  batchNo: common.batchNo,
                  mfgDate: common.mfgDate,
                  expiryDate: common.expiryDate,
                  unitCostPaise: common.purchaseCostPaise,
                  reason: common.reason ?? "CSV import",
                  userId: actorId,
                });
              }
            });
          }
        : null,
    };
  });
}

async function planB2b(rows: Raw[]): Promise<Plan[]> {
  const components = await db.stockItem.findMany({ where: { kind: { in: ["packaging", "base"] } } });
  const bySku = new Map(components.filter((c) => c.sku).map((c) => [c.sku!.toLowerCase(), c]));
  const byName = new Map(components.map((c) => [c.name.trim().toLowerCase(), c]));
  const seenIds = new Set<number>();
  const seenNew = new Set<string>();
  return rows.map((raw, index): Plan => {
    const line = index + 2;
    const sku = (raw.sku ?? "").trim();
    const name = (raw.name ?? "").trim();
    const fail = (error: string): Plan => ({
      check: { line, label: name || sku || "–", action: "unchanged", notes: [], error },
      apply: null,
    });
    if (!sku && !name) return fail(errors.keyBlank);
    const item = (sku ? bySku.get(sku.toLowerCase()) : undefined) ?? (name ? byName.get(name.toLowerCase()) : undefined);
    const common = readCommon(raw, false);
    if (typeof common === "string") return fail(common);
    const madeToOrder = yesNoOf(raw.madeToOrder);
    const active = yesNoOf(raw.active);
    if (madeToOrder === undefined || active === undefined) return fail(errors.yesNo);
    const type = (raw.type ?? "").trim().toLowerCase();
    if (type && !(componentTypes as readonly string[]).includes(type)) return fail(errors.type);

    if (item) {
      if (seenIds.has(item.id)) return fail(errors.duplicate);
      seenIds.add(item.id);
      const data: Record<string, unknown> = {};
      if (common.lowThreshold !== null && common.lowThreshold !== item.lowThreshold) data.lowThreshold = common.lowThreshold;
      if (common.purchaseCostPaise !== null && common.receiveQty === null && common.purchaseCostPaise !== item.purchaseCostPaise) {
        data.purchaseCostPaise = common.purchaseCostPaise;
      }
      if (active !== null && active !== item.active) data.active = active;
      // Only a product base can be made to order.
      if (madeToOrder !== null && item.kind === "base" && madeToOrder !== item.madeToOrder) data.madeToOrder = madeToOrder;
      if (type && type !== item.componentType) data.componentType = type;
      const changed = Object.keys(data).length > 0 || common.receiveQty !== null;
      const extra = [
        ...("active" in data ? [`in use: ${yn(data.active as boolean)}`] : []),
        ...("madeToOrder" in data ? [`made to order: ${yn(data.madeToOrder as boolean)}`] : []),
        ...("componentType" in data ? [`type ${type}`] : []),
      ];
      return {
        check: { line, label: item.name, action: changed ? "update" : "unchanged", notes: notesOf(common, extra), error: null },
        apply: changed
          ? async (actorId) => {
              await db.$transaction(async (tx) => {
                if (Object.keys(data).length > 0) {
                  await tx.stockItem.update({ where: { id: item.id }, data });
                  await logAdminAction(tx, {
                    actorId,
                    action: "inventory.item.update",
                    resource: "StockItem",
                    resourceId: item.id,
                    changes: diffFields(item as Record<string, unknown>, data),
                  });
                }
                if (common.receiveQty !== null) {
                  await receiveStock(tx, {
                    itemId: item.id,
                    quantity: common.receiveQty,
                    unitCostPaise: common.purchaseCostPaise,
                    reason: common.reason ?? "CSV import",
                    userId: actorId,
                  });
                }
              });
            }
          : null,
      };
    }

    // No match: a new component.
    if (!name) return fail(errors.name);
    const key = `${sku.toLowerCase()}|${name.toLowerCase()}`;
    if (seenNew.has(key)) return fail(errors.duplicate);
    seenNew.add(key);
    const kind = (raw.kind ?? "").trim().toLowerCase();
    if (kind !== "packaging" && kind !== "base") return fail(errors.kind);
    const unitText = (raw.unit ?? "").trim().toLowerCase() || "pcs";
    if (!isStockUnit(unitText) || (kind === "packaging" && unitText !== "pcs")) return fail(errors.unit);
    const unit: StockUnitKey = unitText;
    // A SKU another item already has can't be reused (the name didn't match it).
    if (sku && bySku.has(sku.toLowerCase())) return fail(errors.skuTaken);
    const componentType = type || (kind === "base" ? "base" : "other");
    return {
      check: { line, label: name, action: "create", notes: notesOf(common, [`${kind}, ${unit}`]), error: null },
      apply: async (actorId) => {
        await db.$transaction(async (tx) => {
          const created = await tx.stockItem.create({
            data: {
              kind,
              name,
              sku: sku || null,
              unit,
              componentType,
              lowThreshold: common.lowThreshold ?? 0,
              purchaseCostPaise: common.purchaseCostPaise,
              madeToOrder: kind === "base" && madeToOrder === true,
              active: active !== false,
            },
            select: { id: true },
          });
          await logAdminAction(tx, {
            actorId,
            action: "inventory.item.create",
            resource: "StockItem",
            resourceId: created.id,
            changes: { name: { from: null, to: name }, kind: { from: null, to: kind } },
          });
          if (common.receiveQty !== null) {
            await receiveStock(tx, {
              itemId: created.id,
              quantity: common.receiveQty,
              unitCostPaise: common.purchaseCostPaise,
              reason: common.reason ?? "CSV import",
              userId: actorId,
            });
          }
        });
      },
    };
  });
}

/**
 * Reads the file, checks every row, and (when `apply` is set and no row has a
 * problem) makes the changes. Rows that need no change are listed but skipped.
 */
export async function runInventoryImport(
  scope: InventoryScope,
  text: string,
  actorId: string,
  apply: boolean,
): Promise<InventoryImportResult> {
  const table = readTable(text);
  if (!table.ok) return table;
  const first = table.rows[0] ?? {};
  const hasKey = scope === "b2c" ? "slug" in first : "sku" in first || "name" in first;
  if (!hasKey) return { ok: false, error: errors.noKey };
  const plans = scope === "b2c" ? await planB2c(table.rows) : await planB2b(table.rows);
  const checks = plans.map((plan) => plan.check);
  if (!apply || checks.some((check) => check.error)) return { ok: true, checks, applied: null };

  let updated = 0;
  let created = 0;
  for (const plan of plans) {
    if (!plan.apply) continue;
    try {
      await plan.apply(actorId);
    } catch (error) {
      // A row that fails here (stock rules, a clash made since the check) is reported, not hidden.
      plan.check.error = error instanceof StockError ? errors.stock : errors.generic;
      continue;
    }
    if (plan.check.action === "create") created += 1;
    else updated += 1;
  }
  await db.$transaction((tx) =>
    logAdminAction(tx, {
      actorId,
      action: "import.inventory",
      resource: "StockItem",
      resourceId: scope,
      changes: { updated: { from: null, to: updated }, created: { from: null, to: created } },
    }),
  );
  return { ok: true, checks, applied: { updated, created } };
}
