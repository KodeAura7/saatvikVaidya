import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearContentTables } from "../../../tests/setup/content-db";
import { makeAdmin } from "../../../tests/setup/orders";
import { makeProduct } from "../../../tests/setup/shop";
import { createComponent, filterB2b, parseB2bFilters, parseB2cFilters, readB2bOverview, readB2cMatching } from "./inventory";
import { bulkUpdateStockItems, parseInventoryChanges } from "./inventory-bulk";
import { b2bCsv, b2cCsv, runInventoryImport } from "./inventory-io";

// Bulk update, CSV export and CSV import of the two inventories.

let adminId: string;

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
});

beforeEach(async () => {
  adminId = await makeAdmin(db);
});

afterAll(async () => {
  await db.$disconnect();
});

async function finished() {
  const product = await makeProduct(db, { stock: 0 });
  const item = await db.stockItem.findUniqueOrThrow({ where: { productId: product.id } });
  return { product, item };
}

async function component(name: string, kind: "packaging" | "base", unit: "pcs" | "ml" | "g" = "pcs") {
  const result = await createComponent({ kind, name, unit, sku: `SKU-${name.replace(/\W/g, "").toUpperCase()}` }, adminId);
  if (!result.ok) throw new Error("setup failed");
  return db.stockItem.findUniqueOrThrow({ where: { id: result.id } });
}

describe("bulk update of stock items", () => {
  it("reads only the fields that were filled in, and refuses an empty or bad form", () => {
    expect(parseInventoryChanges({}, "b2c")).toMatchObject({ ok: false });
    expect(parseInventoryChanges({ lowThreshold: "abc" }, "b2c")).toMatchObject({ ok: false });
    expect(parseInventoryChanges({ costPercent: "0" }, "b2c")).toMatchObject({ ok: false });
    // Component-only fields are ignored for finished goods, so this is "nothing to change".
    expect(parseInventoryChanges({ active: "no" }, "b2c")).toMatchObject({ ok: false });
    const ok = parseInventoryChanges({ lowThreshold: "12", purchaseCost: "" }, "b2c");
    expect(ok).toMatchObject({ ok: true, changes: { lowThreshold: "12" } });
  });

  it("sets alert level and cost on finished goods and logs each change", async () => {
    const a = await finished();
    const b = await finished();
    const parsed = parseInventoryChanges({ lowThreshold: "12", purchaseCost: "45.50" }, "b2c");
    if (!parsed.ok) throw new Error(parsed.error);
    const result = await bulkUpdateStockItems([a.item.id, b.item.id], parsed.changes, "b2c", adminId);
    expect(result).toEqual({ updated: 2, skipped: 0 });
    expect(await db.stockItem.findUniqueOrThrow({ where: { id: a.item.id } })).toMatchObject({ lowThreshold: 12, purchaseCostPaise: 4550 });
    expect(await db.adminLog.count({ where: { action: "inventory.item.update", resourceId: String(b.item.id) } })).toBe(1);
  });

  it("adds stock to each ticked item through the stock engine", async () => {
    const a = await finished();
    const before = (await db.stockItem.findUniqueOrThrow({ where: { id: a.item.id } })).onHand;
    expect(parseInventoryChanges({ addQuantity: "0" }, "b2c")).toMatchObject({ ok: false });
    expect(parseInventoryChanges({ addQuantity: "-3" }, "b2c")).toMatchObject({ ok: false });
    const parsed = parseInventoryChanges({ addQuantity: "25" }, "b2c");
    if (!parsed.ok) throw new Error(parsed.error);
    expect(await bulkUpdateStockItems([a.item.id], parsed.changes, "b2c", adminId)).toEqual({ updated: 1, skipped: 0 });
    expect((await db.stockItem.findUniqueOrThrow({ where: { id: a.item.id } })).onHand).toBe(before + 25);
    expect(await db.stockMovement.count({ where: { itemId: a.item.id, type: "receipt", quantity: 25 } })).toBe(1);
  });

  it("changes cost by a percentage and skips items with no cost yet", async () => {
    const withCost = await finished();
    const without = await finished();
    await db.stockItem.update({ where: { id: withCost.item.id }, data: { purchaseCostPaise: 10_000 } });
    const parsed = parseInventoryChanges({ costPercent: "10" }, "b2c");
    if (!parsed.ok) throw new Error(parsed.error);
    const result = await bulkUpdateStockItems([withCost.item.id, without.item.id], parsed.changes, "b2c", adminId);
    expect(result).toEqual({ updated: 1, skipped: 1 });
    expect((await db.stockItem.findUniqueOrThrow({ where: { id: withCost.item.id } })).purchaseCostPaise).toBe(11_000);
  });

  it("leaves items of the other inventory alone", async () => {
    const fin = await finished();
    const parsed = parseInventoryChanges({ lowThreshold: "5" }, "b2b");
    if (!parsed.ok) throw new Error(parsed.error);
    expect(await bulkUpdateStockItems([fin.item.id], parsed.changes, "b2b", adminId)).toEqual({ updated: 0, skipped: 1 });
    expect((await db.stockItem.findUniqueOrThrow({ where: { id: fin.item.id } })).lowThreshold).toBe(0);
  });

  it("converts the alert level by unit, deactivates, and only makes a base made-to-order", async () => {
    const base = await component("Bulk syrup base", "base", "ml");
    const jar = await component("Bulk jar", "packaging");
    const parsed = parseInventoryChanges({ lowThreshold: "2", lowThresholdUnit: "L", active: "no", madeToOrder: "yes", componentType: "other" }, "b2b");
    if (!parsed.ok) throw new Error(parsed.error);
    const result = await bulkUpdateStockItems([base.id, jar.id], parsed.changes, "b2b", adminId);
    // The jar counts pieces, so a level in litres doesn't fit it.
    expect(result).toEqual({ updated: 1, skipped: 1 });
    expect(await db.stockItem.findUniqueOrThrow({ where: { id: base.id } })).toMatchObject({ lowThreshold: 2000, active: false, madeToOrder: true, componentType: "other" });
    expect((await db.stockItem.findUniqueOrThrow({ where: { id: jar.id } })).active).toBe(true);
  });
});

describe("inventory CSV export", () => {
  it("writes the filtered B2C list in the import's columns", async () => {
    const { product, item } = await finished();
    await db.stockItem.update({ where: { id: item.id }, data: { lowThreshold: 7, purchaseCostPaise: 1250 } });
    const { filtered } = await readB2cMatching(parseB2cFilters({ q: product.slug }));
    const [header, row] = b2cCsv(filtered).replace(/^﻿/, "").trim().split("\r\n");
    expect(header.split(",").slice(0, 3)).toEqual(["slug", "name", "packSize"]);
    expect(row).toContain(product.slug);
    expect(row).toContain(",7,12.50,");
    expect(filtered).toHaveLength(1);
  });

  it("writes the filtered B2B components", async () => {
    await component("Export jar", "packaging");
    const { allComponents } = filterB2b(await readB2bOverview(), parseB2bFilters({ q: "export jar", status: "ok" }));
    const lines = b2bCsv(allComponents).replace(/^﻿/, "").trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("Export jar");
  });
});

describe("inventory CSV import", () => {
  it("checks first, then updates levels and receives stock for B2C rows", async () => {
    const { product, item } = await finished();
    const file = `slug,lowThreshold,purchaseCost,receiveQty,batchNo,expiryDate,reason\n${product.slug},15,40,24,LOT-1,2099-01-31,Delivery\n`;
    const checked = await runInventoryImport("b2c", file, adminId, false);
    expect(checked).toMatchObject({ ok: true, applied: null, checks: [{ line: 2, action: "update", error: null }] });
    expect((await db.stockItem.findUniqueOrThrow({ where: { id: item.id } })).onHand).toBe(0);

    const applied = await runInventoryImport("b2c", file, adminId, true);
    expect(applied).toMatchObject({ ok: true, applied: { updated: 1, created: 0 } });
    expect(await db.stockItem.findUniqueOrThrow({ where: { id: item.id } })).toMatchObject({ onHand: 24, lowThreshold: 15, purchaseCostPaise: 4000 });
    expect(await db.stockBatch.findFirstOrThrow({ where: { itemId: item.id } })).toMatchObject({ batchNo: "LOT-1", qtyOnHand: 24 });
    expect(await db.stockMovement.findFirstOrThrow({ where: { itemId: item.id } })).toMatchObject({ type: "receipt", userId: adminId, reason: "Delivery" });
  });

  it("changes nothing while any row has a problem, and says which", async () => {
    const { product, item } = await finished();
    const file = [
      "slug,lowThreshold,receiveQty,expiryDate",
      `${product.slug},9,5,2099-01-31`,
      "no-such-slug,1,,",
      `${product.slug},1,,`,
      "x,abc,,",
    ].join("\n");
    const result = await runInventoryImport("b2c", file, adminId, true);
    expect(result).toMatchObject({ ok: true, applied: null });
    if (!result.ok) return;
    expect(result.checks.map((check) => check.error)).toEqual([null, expect.any(String), expect.any(String), expect.any(String)]);
    expect((await db.stockItem.findUniqueOrThrow({ where: { id: item.id } })).lowThreshold).toBe(0);
  });

  it("refuses expired stock, bad dates, files without a key column and empty files", async () => {
    const { product } = await finished();
    const expired = await runInventoryImport("b2c", `slug,receiveQty,expiryDate\n${product.slug},5,2020-01-01\n`, adminId, false);
    expect(expired).toMatchObject({ ok: true, checks: [{ error: expect.any(String) }] });
    const badDate = await runInventoryImport("b2c", `slug,expiryDate\n${product.slug},31/01/2099\n`, adminId, false);
    expect(badDate).toMatchObject({ ok: true, checks: [{ error: expect.any(String) }] });
    expect(await runInventoryImport("b2c", "name,qty\nx,1\n", adminId, false)).toMatchObject({ ok: false });
    expect(await runInventoryImport("b2c", "slug\n", adminId, false)).toMatchObject({ ok: false });
  });

  it("lists rows that need no change without touching them", async () => {
    const { product, item } = await finished();
    await db.stockItem.update({ where: { id: item.id }, data: { lowThreshold: 4 } });
    const result = await runInventoryImport("b2c", `slug,lowThreshold\n${product.slug},4\n`, adminId, true);
    expect(result).toMatchObject({ ok: true, checks: [{ action: "unchanged" }], applied: { updated: 0, created: 0 } });
  });

  it("updates existing components by SKU, adds new ones and receives their stock", async () => {
    const existing = await component("Import cap", "packaging");
    const file = [
      "sku,name,kind,unit,type,lowThreshold,madeToOrder,active,receiveQty",
      `${existing.sku},,,,,50,,no,200`,
      ",Import base,base,ml,base,1000,yes,,5000",
    ].join("\n");
    const result = await runInventoryImport("b2b", file, adminId, true);
    expect(result).toMatchObject({ ok: true, applied: { updated: 1, created: 1 } });
    expect(await db.stockItem.findUniqueOrThrow({ where: { id: existing.id } })).toMatchObject({ lowThreshold: 50, active: false, onHand: 200 });
    expect(await db.stockItem.findFirstOrThrow({ where: { name: "Import base" } })).toMatchObject({ kind: "base", unit: "ml", madeToOrder: true, lowThreshold: 1000, onHand: 5000 });
  });

  it("explains why a new component can't be made", async () => {
    const result = await runInventoryImport("b2b", "name,kind,unit\nLoose thing,,\nBox,packaging,ml\nBottle,tin,pcs\n", adminId, false);
    expect(result.ok && result.checks.every((check) => check.error !== null)).toBe(true);
  });
});
