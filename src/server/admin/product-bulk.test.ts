import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearContentTables } from "../../../tests/setup/content-db";
import { applyImportRows } from "./product-import";
import { bulkDeleteProducts, bulkUpdateProducts, parseBulkChanges } from "./product-bulk";

// Bulk update and delete of ticked products, per line.

const adminId = "bulk-admin";
let top: number[];
let brandLine: number[];

const row = (name: string, extra: Record<string, string> = {}) => ({
  name,
  brand: "Flowgra",
  form: "Churna",
  packSize: "100 g",
  mrp: "200",
  professionalPrice: "150",
  description: "Bulk test.",
  ...extra,
});

beforeEach(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  const customer = await db.userType.findUniqueOrThrow({ where: { key: "customer" } });
  await db.user.create({
    data: {
      id: adminId,
      name: "Bulk Admin",
      email: "bulk-admin@example.test",
      role: "admin",
      userTypeId: customer.id,
      termsAcceptedAt: new Date(),
    },
  });
  await applyImportRows([row("Bulk One"), row("Bulk Two")], "top", adminId);
  await applyImportRows(
    [row("Bulk Brand", { brandMinQty: "50", brandUnitPrice: "80", brandUnitLabel: "bottles" })],
    "brand",
    adminId,
  );
  const find = async (names: string[]) =>
    (await db.product.findMany({ where: { name: { in: names } }, orderBy: { name: "asc" } })).map((p) => p.id);
  top = await find(["Bulk One", "Bulk Two"]);
  brandLine = await find(["Bulk Brand"]);
});

afterAll(async () => {
  await db.$disconnect();
});

function changes(values: Record<string, string>, line: "top" | "brand") {
  const parsed = parseBulkChanges(values, line);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.changes;
}

describe("parseBulkChanges", () => {
  it("refuses when nothing is filled in and rejects bad values", () => {
    expect(parseBulkChanges({ active: "" }, "top").ok).toBe(false);
    expect(parseBulkChanges({ pricePercent: "0" }, "top").ok).toBe(false);
    expect(parseBulkChanges({ gstRate: "7" }, "top").ok).toBe(false);
  });

  it("drops the brand on Build Your Brand and the brand terms on Top brands", () => {
    expect(parseBulkChanges({ brandId: "1" }, "brand").ok).toBe(false);
    expect(parseBulkChanges({ brandMinQty: "10" }, "top").ok).toBe(false);
    expect(parseBulkChanges({ brandMinQty: "10" }, "brand").ok).toBe(true);
  });
});

describe("bulkUpdateProducts", () => {
  it("hides, features and re-prices every ticked product, with tiers and audit entries", async () => {
    await db.bulkPriceTier.create({ data: { productId: top[0]!, minQuantity: 10, pricePaise: 10_000 } });
    const result = await bulkUpdateProducts(
      top,
      changes({ active: "no", featured: "yes", pricePercent: "10", gstRate: "12" }, "top"),
      "top",
      adminId,
    );
    expect(result).toEqual({ ok: true, result: { updated: 2, skipped: 0 } });
    const products = await db.product.findMany({ where: { id: { in: top } }, include: { bulkTiers: true } });
    for (const product of products) {
      expect(product).toMatchObject({ active: false, featured: true, gstRate: 12, mrpPaise: 22_000, professionalPricePaise: 16_500 });
    }
    expect(products.find((p) => p.id === top[0])!.bulkTiers[0]!.pricePaise).toBe(11_000);
    expect(await db.adminLog.count({ where: { action: "product.update", userId: adminId } })).toBe(2);
  });

  it("leaves products of the other line alone", async () => {
    const result = await bulkUpdateProducts([...top, ...brandLine], changes({ moq: "9" }, "top"), "top", adminId);
    expect(result).toEqual({ ok: true, result: { updated: 2, skipped: 1 } });
    expect((await db.product.findUniqueOrThrow({ where: { id: brandLine[0] } })).moq).toBe(3);
  });

  it("sets brand terms on Build Your Brand products", async () => {
    await bulkUpdateProducts(
      brandLine,
      changes({ brandMinQty: "100", brandUnitPrice: "95.50", brandUnitLabel: "jars" }, "brand"),
      "brand",
      adminId,
    );
    expect(await db.product.findUniqueOrThrow({ where: { id: brandLine[0] } })).toMatchObject({
      brandMinQty: 100,
      brandUnitPricePaise: 9550,
      brandUnitLabel: "jars",
    });
  });
});

describe("bulkDeleteProducts", () => {
  it("deletes the ticked products of the line only", async () => {
    const result = await bulkDeleteProducts([...top, ...brandLine], "top", adminId);
    expect(result).toEqual({ deleted: 2, blocked: 0 });
    expect(await db.product.count({ where: { id: { in: top } } })).toBe(0);
    expect(await db.product.count({ where: { id: { in: brandLine } } })).toBe(1);
  });
});
