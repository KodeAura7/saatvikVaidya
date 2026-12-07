import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { captureMessages } from "../../../tests/setup/auth";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeAdmin, makeOrder } from "../../../tests/setup/orders";
import { makeProduct } from "../../../tests/setup/shop";
import { deleteProduct, parseDeleteBlock } from "./catalogue";

// Deleting a product in the admin: past orders keep their lines, and it is
// refused while an order still holds its stock or it has other sizes.

describe("deleting a product", () => {
  let adminId: string;

  beforeAll(async () => {
    await clearContentTables(db);
    await seedDatabase(db);
  });

  beforeEach(async () => {
    await clearAuthTables(db);
    captureMessages();
    adminId = await makeAdmin(db);
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("deletes a paid-for product; the order keeps its line", async () => {
    const order = await makeOrder(db);
    const result = await deleteProduct(order.productId, adminId);
    expect(result).toEqual({ ok: true, brandEligible: false });
    expect(await db.product.findUnique({ where: { id: order.productId } })).toBeNull();
    expect(await db.stockItem.findUnique({ where: { productId: order.productId } })).toBeNull();
    const line = await db.orderItem.findFirstOrThrow({ where: { orderId: order.orderId } });
    expect(line.productId).toBeNull();
    expect(await db.adminLog.count({ where: { action: "product.delete", resourceId: String(order.productId) } })).toBe(1);
  });

  it("is refused while an unpaid order holds its stock", async () => {
    const order = await makeOrder(db, { pay: false });
    expect(await deleteProduct(order.productId, adminId)).toEqual({ ok: false, reason: "inProgress" });
    expect(await db.product.findUnique({ where: { id: order.productId } })).not.toBeNull();
  });

  it("is refused while other sizes are linked to it", async () => {
    const main = await makeProduct(db);
    const size = await makeProduct(db);
    await db.product.update({ where: { id: size.id }, data: { sizeOfId: main.id } });
    expect(await deleteProduct(main.id, adminId)).toEqual({ ok: false, reason: "sizes" });
    expect((await deleteProduct(size.id, adminId))?.ok).toBe(true);
    expect((await deleteProduct(main.id, adminId))?.ok).toBe(true);
  });

  it("returns null for a missing product and reads the refusal from the URL", async () => {
    expect(await deleteProduct(999_999_999, adminId)).toBeNull();
    expect(parseDeleteBlock("sizes")).toBe("sizes");
    expect(parseDeleteBlock(["prepared"])).toBe("prepared");
    expect(parseDeleteBlock("other")).toBeNull();
  });
});
