import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { placeOrder } from "@/server/checkout/orders";
import { createAddress, parseAddress } from "@/server/checkout/addresses";
import { pricingViewerForUserId } from "@/server/pricing";
import { priceFor, type BrandRule } from "@/server/pricing/rules";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeProduct, makeUser, validAddress } from "../../../tests/setup/shop";
import { addToCart, readCart, removeFromCart, setCartQuantity, type CartOwner } from "./cart";

// Top Brands professional pricing (spec C1): a percent off MRP by brand,
// stepped by the cart MRP of the brand lines, for approved professionals only.

const shipping = { feePaise: 8_000, freeFromPaise: 99_900 };
// ₹1,000 MRP, so 10 units are exactly ₹10,000 of cart MRP.
const MRP = 100_000;

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
});
beforeEach(async () => {
  await clearAuthTables(db);
});
afterAll(async () => {
  await db.$disconnect();
});

async function buyer(type: string, status: "none" | "pending" | "approved" | "rejected") {
  const userId = await makeUser(db, { type, verificationStatus: status });
  const viewer = await pricingViewerForUserId(userId);
  if (!viewer) throw new Error("no viewer");
  return { userId, viewer, owner: { kind: "user", userId } as CartOwner };
}

async function fill(owner: CartOwner, lines: { productId: number; quantity: number }[]) {
  for (const line of lines) {
    const added = await addToCart(owner, line.productId, line.quantity);
    if (!added.ok) throw new Error(JSON.stringify(added.error));
  }
}

describe("priceFor with a brand rule", () => {
  const rule: BrandRule = { percent: 35, abovePercent: 40, thresholdPaise: 1_000_000 };
  const product = { mrpPaise: MRP, professionalPricePaise: 1, bulkTiers: [], brandRule: rule };
  const pro = { kind: "professional", professional: true, bulk: false } as const;

  it("ignores the product's own professional price and uses the base rate alone", () => {
    expect(priceFor(product, pro, 1)).toMatchObject({ unitPaise: 65_000, tier: "professional" });
  });

  it("steps from 35 to 40 percent just above the threshold", () => {
    expect(priceFor(product, pro, 1, 0, 1_000_000).unitPaise).toBe(65_000);
    expect(priceFor(product, pro, 1, 0, 1_000_001).unitPaise).toBe(60_000);
  });

  it("gives guests and customers MRP", () => {
    expect(priceFor(product, { kind: "guest", professional: false, bulk: false }, 1).unitPaise).toBe(MRP);
    expect(priceFor(product, { kind: "customer", professional: false, bulk: false }, 1).unitPaise).toBe(MRP);
  });
});

describe("brand pricing in the cart", () => {
  it("takes 35% off Pranacharya at exactly Rs 10,000 and 40% at Rs 10,001", async () => {
    const pranacharya = await makeProduct(db, { brandKey: "pranacharya", mrpPaise: MRP, stock: 100 });
    const penny = await makeProduct(db, { brandKey: "flowgra", mrpPaise: 100, stock: 100 });
    const { owner, viewer } = await buyer("doctor", "approved");

    await fill(owner, [{ productId: pranacharya.id, quantity: 10 }]);
    let cart = await readCart(owner, viewer, shipping);
    expect(cart.lines[0]).toMatchObject({ unitPaise: 65_000, lineTotalPaise: 650_000, tier: "professional" });

    // Rs 1 more of Flowgra MRP takes the cart MRP to Rs 10,001: both lines step up.
    await fill(owner, [{ productId: penny.id, quantity: 1 }]);
    cart = await readCart(owner, viewer, shipping);
    expect(cart.lines.map((l) => l.unitPaise)).toEqual([60_000, 60]);

    // Removing it, or lowering the quantity, recalculates.
    await removeFromCart(owner, penny.id);
    cart = await readCart(owner, viewer, shipping);
    expect(cart.lines[0].unitPaise).toBe(65_000);
    await setCartQuantity(owner, pranacharya.id, 9);
    expect((await readCart(owner, viewer, shipping)).lines[0].unitPaise).toBe(65_000);
  });

  it("takes 40% off Sabka Vaidya at any cart MRP", async () => {
    const sabka = await makeProduct(db, { brandKey: "sabka-vaidya", mrpPaise: MRP, stock: 100 });
    const { owner, viewer } = await buyer("clinic", "approved");
    await fill(owner, [{ productId: sabka.id, quantity: 1 }]);
    expect((await readCart(owner, viewer, shipping)).lines[0].unitPaise).toBe(60_000);
  });

  it("mixes brands: only rule brands count towards the cart MRP; other brands keep their price", async () => {
    const sabka = await makeProduct(db, { brandKey: "sabka-vaidya", mrpPaise: MRP, stock: 100 });
    const flowgra = await makeProduct(db, { brandKey: "flowgra", mrpPaise: MRP, stock: 100 });
    const other = await makeProduct(db, { mrpPaise: MRP * 50, professionalPricePaise: 4_000_000, stock: 100 });
    const { owner, viewer } = await buyer("doctor", "approved");
    // Rs 5,000 + Rs 4,000 of rule-brand MRP; the unbranded Rs 50,000 line doesn't count.
    await fill(owner, [
      { productId: sabka.id, quantity: 5 },
      { productId: flowgra.id, quantity: 4 },
      { productId: other.id, quantity: 1 },
    ]);
    let cart = await readCart(owner, viewer, shipping);
    expect(cart.lines.map((l) => l.unitPaise)).toEqual([60_000, 65_000, 4_000_000]);
    // Sabka's lines count towards Flowgra's step: 5 + 6 units is Rs 11,000.
    await setCartQuantity(owner, flowgra.id, 6);
    cart = await readCart(owner, viewer, shipping);
    expect(cart.lines.map((l) => l.unitPaise)).toEqual([60_000, 60_000, 4_000_000]);
  });

  it("gives customers, pending and rejected professionals the standard price", async () => {
    const product = await makeProduct(db, { brandKey: "pranacharya", mrpPaise: MRP, stock: 100 });
    for (const [type, status] of [
      ["customer", "none"],
      ["doctor", "pending"],
      ["doctor", "rejected"],
    ] as const) {
      const { owner, viewer } = await buyer(type, status);
      await fill(owner, [{ productId: product.id, quantity: 11 }]);
      const cart = await readCart(owner, viewer, shipping);
      expect(cart.lines[0]).toMatchObject({ unitPaise: MRP, tier: "mrp" });
      expect(JSON.stringify(cart)).not.toContain("65000");
      expect(JSON.stringify(cart)).not.toContain("60000");
    }
  });

  it("an order's total equals the cart total at checkout", async () => {
    const a = await makeProduct(db, { brandKey: "pranacharya", mrpPaise: MRP, stock: 100 });
    const b = await makeProduct(db, { brandKey: "sabka-vaidya", mrpPaise: 100, stock: 100 });
    const { userId, owner, viewer } = await buyer("doctor", "approved");
    const parsed = parseAddress(validAddress);
    if (!parsed.success) throw new Error("fixture should be valid");
    const address = await createAddress(userId, parsed.data);
    if (!address.ok) throw new Error("address not created");
    await fill(owner, [
      { productId: a.id, quantity: 10 },
      { productId: b.id, quantity: 1 },
    ]);
    const cart = await readCart(owner, viewer, shipping);
    expect(cart.lines.map((l) => l.unitPaise)).toEqual([60_000, 60]);

    const result = await placeOrder({
      userId,
      viewer,
      addressId: address.id,
      checkoutKey: randomUUID(),
      expectedTotalPaise: cart.totals.totalPaise,
      shipping,
    });
    if (!result.ok) throw new Error(`order refused: ${result.error}`);
    const order = await db.order.findUniqueOrThrow({
      where: { id: result.orderId },
      include: { items: { orderBy: { id: "asc" } } },
    });
    expect(order.totalPaise).toBe(cart.totals.totalPaise);
    expect(order.items.map((i) => i.unitPaise)).toEqual([60_000, 60]);
  });
});
