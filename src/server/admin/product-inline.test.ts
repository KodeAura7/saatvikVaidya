import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearContentTables } from "../../../tests/setup/content-db";
import { applyImportRows } from "./product-import";
import { inlineRowsSchema, inlineUpdateProducts } from "./product-inline";

// In-table edits of form, category and practice areas.

const adminId = "inline-admin";
let productId: number;
let formId: number;
let otherFormId: number;
let areaIds: number[];

beforeEach(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  const customer = await db.userType.findUniqueOrThrow({ where: { key: "customer" } });
  await db.user.create({
    data: {
      id: adminId,
      name: "Inline Admin",
      email: "inline-admin@example.test",
      role: "admin",
      userTypeId: customer.id,
      termsAcceptedAt: new Date(),
    },
  });
  await applyImportRows(
    [{ name: "Inline One", brand: "Flowgra", form: "Churna", packSize: "100 g", mrp: "200", professionalPrice: "150", description: "Inline test." }],
    "top",
    adminId,
  );
  productId = (await db.product.findFirstOrThrow({ where: { name: "Inline One" } })).id;
  const forms = await db.category.findMany({ where: { kind: "FORM" }, orderBy: { id: "asc" } });
  formId = (await db.product.findUniqueOrThrow({ where: { id: productId } })).formId;
  otherFormId = forms.find((f) => f.id !== formId)!.id;
  areaIds = (await db.category.findMany({ where: { kind: "PRACTICE_AREA" }, orderBy: { id: "asc" }, take: 2 })).map((a) => a.id);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("inlineUpdateProducts", () => {
  it("changes form, category and areas and logs it", async () => {
    const result = await inlineUpdateProducts(
      [{ id: productId, formId: otherFormId, category: "UNANI", areaIds }],
      "top",
      adminId,
    );
    expect(result).toEqual({ saved: [productId], failed: [] });
    const product = await db.product.findUniqueOrThrow({ where: { id: productId }, include: { practiceAreas: true } });
    expect(product.formId).toBe(otherFormId);
    expect(product.system).toBe("UNANI");
    expect(product.practiceAreas.map((a) => a.id).sort()).toEqual([...areaIds].sort());
    expect(await db.adminLog.count({ where: { resourceId: String(productId), action: "product.update" } })).toBeGreaterThan(0);
  });

  it("can clear every practice area", async () => {
    await inlineUpdateProducts([{ id: productId, areaIds }], "top", adminId);
    await inlineUpdateProducts([{ id: productId, areaIds: [] }], "top", adminId);
    const product = await db.product.findUniqueOrThrow({ where: { id: productId }, include: { practiceAreas: true } });
    expect(product.practiceAreas).toHaveLength(0);
  });

  it("refuses a form that is really a practice area, and leaves the product alone", async () => {
    const result = await inlineUpdateProducts([{ id: productId, formId: areaIds[0] }], "top", adminId);
    expect(result.failed).toEqual([productId]);
    expect((await db.product.findUniqueOrThrow({ where: { id: productId } })).formId).toBe(formId);
  });

  it("refuses a category from the other line and products outside the line", async () => {
    expect((await inlineUpdateProducts([{ id: productId, category: "PATENT" }], "top", adminId)).failed).toEqual([productId]);
    expect((await inlineUpdateProducts([{ id: productId, category: "PATENT" }], "brand", adminId)).failed).toEqual([productId]);
  });

  it("keeps saving the others when one fails", async () => {
    const result = await inlineUpdateProducts(
      [{ id: 999999, category: "UNANI" }, { id: productId, category: "UNANI" }],
      "top",
      adminId,
    );
    expect(result).toEqual({ saved: [productId], failed: [999999] });
  });
});

describe("inlineRowsSchema", () => {
  it("rejects empty and unknown values", () => {
    expect(inlineRowsSchema.safeParse([]).success).toBe(false);
    expect(inlineRowsSchema.safeParse([{ id: 1, category: "OTHER" }]).success).toBe(false);
    expect(inlineRowsSchema.safeParse([{ id: 1, areaIds: [-1] }]).success).toBe(false);
    expect(inlineRowsSchema.safeParse([{ id: 1, category: "AYURVEDA" }]).success).toBe(true);
  });
});
