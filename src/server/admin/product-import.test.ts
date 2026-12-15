import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { guessMapping } from "@/lib/product-import";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearContentTables } from "../../../tests/setup/content-db";
import { applyImportRows, checkImportRows, readImportCsv } from "./product-import";

// Product CSV import: reading the file, mapping guesses, row checks (same
// rules as the product form) and adding products.

const adminId = "import-admin";

const row = (overrides: Record<string, string> = {}) => ({
  name: "Import Test Churna",
  brand: "Flowgra",
  form: "Churna",
  areas: "Joint & muscle care",
  packSize: "100 g",
  mrp: "₹250",
  description: "Imported from a CSV.",
  ...overrides,
});

beforeEach(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  const customer = await db.userType.findUniqueOrThrow({ where: { key: "customer" } });
  await db.user.create({
    data: {
      id: adminId,
      name: "Import Admin",
      email: "import-admin@example.test",
      role: "admin",
      userTypeId: customer.id,
      termsAcceptedAt: new Date(),
    },
  });
});

afterAll(async () => {
  await db.$disconnect();
});

describe("readImportCsv", () => {
  it("returns headings and rows, padded to the heading width", () => {
    const result = readImportCsv('Name,Price\n"Churna, A",100\nB\n');
    expect(result).toEqual({
      ok: true,
      headers: ["Name", "Price"],
      rows: [["Churna, A", "100"], ["B", ""]],
    });
  });

  it("refuses a file with no data rows", () => {
    expect(readImportCsv("Name,Price\n").ok).toBe(false);
  });
});

describe("guessMapping", () => {
  it("matches headings to fields and never gives a column twice", () => {
    const mapping = guessMapping(["Product Name", "MRP", "Brand", "Pack Size", "Brand Unit Price", "Price"]);
    expect(mapping.name).toBe(0);
    expect(mapping.mrp).toBe(1);
    expect(mapping.brand).toBe(2);
    expect(mapping.packSize).toBe(3);
    expect(mapping.brandUnitPrice).toBe(4);
    expect(mapping.description).toBe(-1);
  });
});

describe("checkImportRows", () => {
  it("accepts a good row and reports names that don't exist", async () => {
    const { checks } = await checkImportRows(
      [row(), row({ name: "Other", brand: "Nope", form: "Nothing", areas: "Joint & muscle care, Made Up" })],
      "top",
    );
    expect(checks[0]).toEqual({ ok: true, errors: {} });
    expect(checks[1]!.ok).toBe(false);
    expect(Object.keys(checks[1]!.errors).sort()).toEqual(["areas", "brand", "form"]);
  });

  it("applies fallbacks: professional price = MRP, GST 5, moq 3", async () => {
    const { inputs } = await checkImportRows([row()], "top");
    expect(inputs[0]).toMatchObject({
      mrpPaise: 25000,
      professionalPricePaise: 25000,
      gstRate: 5,
      moq: 3,
      brandEligible: false,
      active: true,
    });
  });

  it("flags a repeated web address inside the file and one already used", async () => {
    const dup = await checkImportRows([row(), row()], "top");
    expect(dup.checks[1]!.errors.slug).toBeDefined();
    await applyImportRows([row()], "top", adminId);
    const taken = await checkImportRows([row()], "top");
    expect(taken.checks[0]!.errors.slug).toBeDefined();
  });

  it("needs the brand terms for Build Your Brand products", async () => {
    const missing = await checkImportRows([row()], "brand");
    expect(missing.checks[0]!.ok).toBe(false);
    expect(missing.checks[0]!.errors.brandMinQty).toBeDefined();
    const good = await checkImportRows(
      [row({ brandMinQty: "50", brandUnitPrice: "80", brandUnitLabel: "bottles" })],
      "brand",
    );
    expect(good.checks[0]!.ok).toBe(true);
    expect(good.inputs[0]).toMatchObject({ brandEligible: true, brandMinQty: 50, brandUnitPricePaise: 8000 });
  });
});

describe("applyImportRows", () => {
  it("adds nothing while any row has a problem", async () => {
    const before = await db.product.count();
    const result = await applyImportRows([row(), row({ name: "Bad", mrp: "" })], "top", adminId);
    expect(result.ok).toBe(false);
    expect(await db.product.count()).toBe(before);
  });

  it("adds each row as a product with a stock item and audit entry", async () => {
    const result = await applyImportRows(
      [row(), row({ name: "Second Churna", mrp: "300", professionalPrice: "200" })],
      "top",
      adminId,
    );
    expect(result).toEqual({ ok: true, created: 2 });
    const product = await db.product.findUniqueOrThrow({
      where: { slug: "import-test-churna" },
      include: { practiceAreas: true },
    });
    expect(product.practiceAreas).toHaveLength(1);
    expect(product.brandEligible).toBe(false);
    expect(await db.adminLog.count({ where: { action: "product.create", userId: adminId } })).toBe(2);
  });
});
