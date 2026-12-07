import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { captureMessages } from "../../../tests/setup/auth";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeOrder } from "../../../tests/setup/orders";
import { makeProduct } from "../../../tests/setup/shop";
import { removeTopBrandProducts } from "./remove-top-brands";

// Emptying the Top Brands shop: plain products go (with their stock item and
// photo files), ordered ones are only hidden, Build Your Brand items stay.

const storageDir = join(tmpdir(), "saatvik-vaidya-remove-top-brands");

describe("removing the Top Brands products", () => {
  beforeAll(async () => {
    await clearContentTables(db);
    await seedDatabase(db);
  });

  beforeEach(async () => {
    await clearAuthTables(db);
    captureMessages();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("deletes unordered ones, hides ordered ones and keeps Build Your Brand items", async () => {
    const plain = await makeProduct(db);
    const size = await makeProduct(db);
    await db.product.update({ where: { id: size.id }, data: { sizeOfId: plain.id } });
    const fileKey = `products/${plain.id}/photo-test.jpg`;
    await db.productImage.create({
      data: { productId: plain.id, fileKey, contentType: "image/jpeg", sizeBytes: 3, alt: "Photo" },
    });
    const filePath = join(storageDir, fileKey);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, "jpg");
    const ordered = await makeOrder(db);
    const branded = await makeProduct(db, { brand: { minQty: 4, unitPricePaise: 10_000 } });

    const result = await removeTopBrandProducts(db, storageDir);

    expect(result.hidden).toBeGreaterThanOrEqual(1);
    expect(result.filesRemoved).toBe(1);
    expect(await db.product.findUnique({ where: { id: plain.id } })).toBeNull();
    expect(await db.product.findUnique({ where: { id: size.id } })).toBeNull();
    expect(await db.stockItem.findUnique({ where: { productId: plain.id } })).toBeNull();
    expect(existsSync(filePath)).toBe(false);
    expect((await db.product.findUniqueOrThrow({ where: { id: ordered.productId } })).active).toBe(false);
    expect(await db.orderItem.count({ where: { productId: ordered.productId } })).toBe(1);
    expect((await db.product.findUniqueOrThrow({ where: { id: branded.id } })).active).toBe(true);
    expect(await db.product.count({ where: { brandEligible: false, active: true } })).toBe(0);

    // Safe to repeat.
    const again = await removeTopBrandProducts(db, storageDir);
    expect(again.deleted).toBe(0);
  });
});
