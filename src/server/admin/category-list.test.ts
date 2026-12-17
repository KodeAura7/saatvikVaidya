import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { resetAuthData, userTypeIds } from "../../../tests/setup/auth";
import { clearContentTables } from "../../../tests/setup/content-db";
import {
  bulkDeleteCategories,
  bulkSetCategoriesActive,
  categoryFiltersSchema,
  categoryInlineRowsSchema,
  inlineUpdateCategories,
  listCategoryItems,
  listAdminCategories,
  parseCategoryColumns,
} from "./category-list";

const adminId = "category-list-admin";
const filters = (query: Record<string, string> = {}) => categoryFiltersSchema.parse(query);

beforeEach(async () => {
  await clearContentTables(db);
  await resetAuthData(db);
  const types = await userTypeIds(db);
  await db.user.create({
    data: {
      id: adminId,
      name: "Category Admin",
      email: "category-admin@example.test",
      role: "admin",
      userTypeId: types.customer,
      termsAcceptedAt: new Date(),
    },
  });
  await seedDatabase(db);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("categories list", () => {
  it("lists every category in display order, with item counts", async () => {
    const { categories, total } = await listAdminCategories(filters({ perPage: "100" }));
    expect(total).toBe(await db.category.count());
    const orders = categories.map((c) => c.sortOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    const form = categories.find((c) => c.kind === "FORM")!;
    expect(form.items).toBe(await db.product.count({ where: { formId: form.id } }));
  });

  it("searches, filters and pages", async () => {
    const { categories } = await listAdminCategories(filters({ perPage: "100" }));
    const target = categories[0];
    const found = await listAdminCategories(filters({ q: target.key.toUpperCase() }));
    expect(found.categories.map((c) => c.id)).toContain(target.id);

    const forms = await listAdminCategories(filters({ kind: "FORM", perPage: "100" }));
    expect(forms.categories.every((c) => c.kind === "FORM")).toBe(true);

    await db.category.update({ where: { id: target.id }, data: { active: false } });
    const hidden = await listAdminCategories(filters({ status: "hidden" }));
    expect(hidden.categories.map((c) => c.id)).toEqual([target.id]);

    const paged = await listAdminCategories(filters({ perPage: "15", page: "999" }));
    expect(paged.page).toBe(paged.pageCount);
  });

  it("sorts by name in both directions and ignores unknown values", async () => {
    const asc = await listAdminCategories(filters({ sort: "name", perPage: "100" }));
    const desc = await listAdminCategories(filters({ sort: "-name", perPage: "100" }));
    expect(desc.categories.map((c) => c.id)).toEqual(asc.categories.map((c) => c.id).reverse());
    expect(filters({ sort: "drop table", status: "nope" })).toMatchObject({
      sort: { key: "order", dir: "asc" },
      status: [],
    });
  });

  it("keeps the name column and drops unknown columns", () => {
    expect(parseCategoryColumns(undefined)).toContain("name");
    expect(parseCategoryColumns("key,bogus,items")).toEqual(["name", "key", "items"]);
  });
});

describe("categories bulk changes", () => {
  it("hides and shows the ticked categories and audits each change", async () => {
    const [a, b] = await db.category.findMany({ take: 2 });
    expect(await bulkSetCategoriesActive([a.id, b.id], false, adminId)).toBe(2);
    expect(await bulkSetCategoriesActive([a.id, b.id], false, adminId)).toBe(0);
    expect((await db.category.findUnique({ where: { id: a.id } }))?.active).toBe(false);
    expect(await db.adminLog.count({ where: { resource: "Category", action: "home.update" } })).toBe(2);
    expect(await bulkSetCategoriesActive([a.id], true, adminId)).toBe(1);
  });

  it("deletes categories, keeping a form that still has products", async () => {
    const used = await db.category.findFirstOrThrow({ where: { kind: "FORM", formProducts: { some: {} } } });
    const free = await db.category.create({
      data: { key: "bulk-free-area", kind: "PRACTICE_AREA", name: "Free area" },
    });
    const result = await bulkDeleteCategories([used.id, free.id, 999_999], adminId);
    expect(result).toEqual({ deleted: 1, blocked: 1 });
    expect(await db.category.findUnique({ where: { id: used.id } })).not.toBeNull();
    expect(await db.category.findUnique({ where: { id: free.id } })).toBeNull();
    expect(await db.adminLog.count({ where: { resource: "Category", action: "home.delete" } })).toBe(1);
  });

  it("saves in-table edits, audits them and reports a key already in use", async () => {
    const [a, b, c] = await db.category.findMany({ where: { kind: "FORM" }, take: 3, orderBy: { id: "asc" } });
    const rows = categoryInlineRowsSchema.parse([
      { id: a.id, name: "Renamed form", key: "renamed-form", sortOrder: 7, active: false, showInTopBrands: true },
      { id: b.id, key: c.key },
    ]);
    const result = await inlineUpdateCategories(rows, adminId);
    expect(result).toEqual({ saved: [a.id], failed: [b.id] });
    const after = await db.category.findUniqueOrThrow({ where: { id: a.id } });
    expect(after).toMatchObject({ name: "Renamed form", key: "renamed-form", sortOrder: 7, active: false, showInTopBrands: true });
    expect(await db.adminLog.count({ where: { resource: "Category", resourceId: String(a.id), action: "home.update" } })).toBe(1);
    expect(categoryInlineRowsSchema.safeParse([{ id: a.id, key: "Bad Key" }]).success).toBe(false);
    expect(categoryInlineRowsSchema.safeParse([{ id: a.id, name: " " }]).success).toBe(false);
  });

  it("changes a category's type, but not a product form that has products", async () => {
    const used = await db.category.findFirstOrThrow({ where: { kind: "FORM", formProducts: { some: {} } } });
    const area = await db.category.create({ data: { key: "kind-area", kind: "PRACTICE_AREA", name: "Kind area", showInTopBrands: true } });
    const result = await inlineUpdateCategories(categoryInlineRowsSchema.parse([{ id: used.id, kind: "PRACTICE_AREA" }, { id: area.id, kind: "FORM" }]), adminId);
    expect(result).toEqual({ saved: [area.id], failed: [used.id] });
    expect((await db.category.findUniqueOrThrow({ where: { id: area.id } })).kind).toBe("FORM");
    expect((await db.category.findUniqueOrThrow({ where: { id: used.id } })).kind).toBe("FORM");
  });

  it("lists the products attached to a category", async () => {
    const form = await db.category.findFirstOrThrow({ where: { kind: "FORM", formProducts: { some: {} } } });
    const data = await listCategoryItems(form.id);
    expect(data?.kind).toBe("FORM");
    expect(data?.total).toBe(await db.product.count({ where: { formId: form.id } }));
    expect(data!.items.length).toBeGreaterThan(0);
    expect(await listCategoryItems(999_999)).toBeNull();
  });
});
