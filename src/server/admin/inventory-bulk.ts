import "server-only";
import { z } from "zod";
import { inventoryTools } from "@/content/inventory-tools";
import { componentTypes, stockUnits, toBaseQuantity } from "@/lib/inventory";
import { rupeesToPaise } from "@/lib/format";
import { db } from "@/server/db";
import { receiveStock } from "@/server/inventory/engine";
import { diffFields, logAdminAction } from "./audit";

// Bulk changes to the stock items ticked on the admin inventory lists: set the
// alert level, the cost, add stock, and (for components) in use, made to order
// and type.
// Each item is changed in its own transaction with its own audit entry, so one
// that can't take a value doesn't stop the others. Stock counts are never
// set here: adding stock goes through the stock engine (receiveStock), so each
// addition is a movement with the admin who made it.
// Callers check the admin session first.

export const INVENTORY_BULK_MAX_IDS = 200;
export type InventoryScope = "b2c" | "b2b";

const errors = inventoryTools.bulk.errors;
const blank = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blank, schema.optional());
const yesNo = z.enum(["yes", "no"]).transform((value) => value === "yes");

export const inventoryIdsSchema = z
  .array(z.coerce.number().int().positive().max(2_147_483_647))
  .min(1, errors.none)
  .max(INVENTORY_BULK_MAX_IDS, errors.tooMany);

const changesSchema = z.object({
  lowThreshold: optional(z.string().trim().regex(/^\d{1,9}(\.\d{1,3})?$/, errors.threshold)),
  lowThresholdUnit: optional(z.enum(["pcs", "g", "kg", "ml", "L"])),
  purchaseCost: optional(z.string().trim().regex(/^\d{1,7}(\.\d{1,2})?$/, errors.cost)),
  costPercent: optional(z.coerce.number().min(-90, errors.percent).max(500, errors.percent).refine((v) => v !== 0, errors.percent)),
  addQuantity: optional(z.string().trim().regex(/^\d{1,9}(\.\d{1,3})?$/, errors.quantity).refine((v) => Number(v) > 0, errors.quantity)),
  addQuantityUnit: optional(z.enum(["pcs", "g", "kg", "ml", "L"])),
  active: optional(yesNo),
  madeToOrder: optional(yesNo),
  componentType: optional(z.enum(componentTypes)),
});

export type InventoryBulkChanges = z.output<typeof changesSchema>;

/** The fields only components have; finished goods ignore them. */
const COMPONENT_ONLY = ["active", "madeToOrder", "componentType"] as const;

/** Reads the update panel's fields. Blank fields are left as they are. */
export function parseInventoryChanges(values: Record<string, string>, scope: InventoryScope) {
  const parsed = changesSchema.safeParse(values);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? errors.generic };
  const changes: InventoryBulkChanges = { ...parsed.data };
  if (scope === "b2c") for (const key of COMPONENT_ONLY) delete changes[key];
  // A unit only matters with a level.
  if (changes.lowThreshold === undefined) delete changes.lowThresholdUnit;
  if (changes.addQuantity === undefined) delete changes.addQuantityUnit;
  const { lowThreshold, purchaseCost, costPercent, addQuantity, active, madeToOrder, componentType } = changes;
  if ([lowThreshold, purchaseCost, costPercent, addQuantity, active, madeToOrder, componentType].every((value) => value === undefined)) {
    return { ok: false as const, error: errors.nothing };
  }
  return { ok: true as const, changes };
}

export type InventoryBulkResult = { updated: number; skipped: number };

export async function bulkUpdateStockItems(
  ids: number[],
  changes: InventoryBulkChanges,
  scope: InventoryScope,
  actorId: string,
): Promise<InventoryBulkResult> {
  let updated = 0;
  let skipped = 0;
  for (const itemId of [...new Set(ids)]) {
    const done = await db.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({
        where: { id: itemId, kind: scope === "b2c" ? "finished" : { in: ["packaging", "base"] } },
      });
      if (!item) return false;
      const data: Record<string, unknown> = {};
      if (changes.lowThreshold !== undefined) {
        const entry = changes.lowThresholdUnit ?? item.unit;
        const level = toBaseQuantity(changes.lowThreshold, entry, item.unit);
        if (level === null || level < 0) return false;
        data.lowThreshold = level;
      }
      if (changes.purchaseCost !== undefined) {
        const paise = rupeesToPaise(changes.purchaseCost);
        if (paise === null || paise <= 0) return false;
        data.purchaseCostPaise = paise;
      }
      if (changes.costPercent !== undefined) {
        // A cost that was never set has nothing to scale.
        if (item.purchaseCostPaise === null) return false;
        data.purchaseCostPaise = Math.max(1, Math.round(item.purchaseCostPaise * (1 + changes.costPercent / 100)));
      }
      if (scope === "b2b") {
        if (changes.active !== undefined) data.active = changes.active;
        if (changes.componentType !== undefined) data.componentType = changes.componentType;
        // Only a product base can be made to order.
        if (changes.madeToOrder !== undefined) {
          if (item.kind !== "base") return changes.madeToOrder === false;
          data.madeToOrder = changes.madeToOrder;
        }
      }
      let added = 0;
      if (changes.addQuantity !== undefined) {
        const quantity = toBaseQuantity(changes.addQuantity, changes.addQuantityUnit ?? item.unit, item.unit);
        if (quantity === null || quantity <= 0) return false;
        added = quantity;
      }
      const changed = diffFields(item as Record<string, unknown>, data);
      if (Object.keys(changed).length > 0) {
        await tx.stockItem.update({ where: { id: itemId }, data });
        await logAdminAction(tx, {
          actorId,
          action: "inventory.item.update",
          resource: "StockItem",
          resourceId: itemId,
          changes: changed,
        });
      }
      // Stock goes in last, once the other values are known to fit.
      if (added > 0) await receiveStock(tx, { itemId, quantity: added, reason: "Bulk update", userId: actorId });
      return true;
    });
    if (done) updated += 1;
    else skipped += 1;
  }
  return { updated, skipped };
}

/** True when a unit key is one the stock units accept (used by import and tests). */
export const isStockUnit = (value: string): value is (typeof stockUnits)[number] => (stockUnits as readonly string[]).includes(value);
