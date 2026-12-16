import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { guessMapping, IMPORT_FIELDS } from "@/lib/product-import";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearContentTables } from "../../../tests/setup/content-db";
import { productsCsv } from "./product-export";
import { applyImportRows, readImportCsv } from "./product-import";

const adminId = "export-admin";

beforeEach(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  const customer = await db.userType.findUniqueOrThrow({ where: { key: "customer" } });
  await db.product.deleteMany();
  await db.user.create({
    data: { id: adminId, name: "Export Admin", email: "export-admin@example.test", role: "admin", userTypeId: customer.id, termsAcceptedAt: new Date() },
  });
});

afterAll(async () => {
  await db.$disconnect();
});

describe("productsCsv", () => {
  it("exports a line in a format the import reads back, field for field", async () => {
    await applyImportRows(
      [{
        name: "Round Trip, Churna", brand: "Flowgra", form: "Churna", areas: "Joint & muscle care", packSize: "100 g",
        mrp: "1250.50", professionalPrice: "900", gstRate: "12", hsnCode: "30049011", moq: "5",
        description: "Line one.\nLine \"two\".", ingredients: "Ashwagandha", active: "no",
        brandMinQty: "50", brandUnitPrice: "80", brandUnitLabel: "bottles",
      }],
      "brand",
      adminId,
    );
    const { csv, rows } = await productsCsv("brand", adminId);
    expect(rows).toBe(1);
    expect((await productsCsv("top", adminId)).rows).toBe(0);

    const read = readImportCsv(csv);
    if (!read.ok) throw new Error(read.error);
    const mapping = guessMapping(read.headers);
    for (const field of IMPORT_FIELDS) expect(mapping[field], field).toBeGreaterThanOrEqual(0);

    // Re-import on a clean catalogue.
    const exported = await db.product.findFirstOrThrow({ where: { brandEligible: true }, include: { practiceAreas: true } });
    await db.product.delete({ where: { id: exported.id } });
    const values = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, read.rows[0]![mapping[f]]!]));
    expect(await applyImportRows([values], "brand", adminId)).toEqual({ ok: true, created: 1 });
    const again = await db.product.findFirstOrThrow({ where: { slug: exported.slug }, include: { practiceAreas: true } });
    expect(again).toMatchObject({
      name: "Round Trip, Churna", mrpPaise: 125050, professionalPricePaise: 90000, gstRate: 12, hsnCode: "30049011",
      moq: 5, description: 'Line one.\nLine "two".', active: false, brandMinQty: 50, brandUnitPricePaise: 8000, brandUnitLabel: "bottles",
    });
    expect(again.practiceAreas.map((a) => a.id)).toEqual(exported.practiceAreas.map((a) => a.id));
  });
});
