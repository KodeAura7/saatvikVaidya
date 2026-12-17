import "server-only";
import { productImport as copy } from "@/content/product-import";
import {
  IMPORT_FIELDS,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  truthy,
  type ImportField,
  type ImportRowValues,
  type ProductImportLine,
} from "@/lib/product-import";
import { parseCsv } from "@/server/brand/import";
import { db } from "@/server/db";
import { slugify } from "@/lib/catalogue";
import { createdFields, logAdminAction } from "./audit";
import { createProduct, parseProductForm } from "./catalogue";

// The admin's product CSV import. Reading the file only splits it into
// headings and rows; the admin then maps columns to fields and edits the
// rows in a table. Every row is checked with the same rules as the product
// form (parseProductForm) and added with the same createProduct, so an
// imported product is no different from one made by hand. Callers check the
// admin session first.

const errors = copy.errors;

export type ReadFileResult =
  | { ok: true; headers: string[]; rows: string[][] }
  | { ok: false; error: string };

/** Splits CSV text into its heading row and data rows. Changes nothing. */
export function readImportCsv(text: string): ReadFileResult {
  if (new TextEncoder().encode(text).byteLength > IMPORT_MAX_BYTES) return { ok: false, error: errors.tooLarge };
  if (text.includes("\u0000")) return { ok: false, error: errors.encoding };
  const all = parseCsv(text.replace(/^﻿/, ""));
  const [headers, ...rows] = all;
  if (!headers || rows.length === 0) return { ok: false, error: errors.empty };
  if (rows.length > IMPORT_MAX_ROWS) return { ok: false, error: errors.tooMany };
  const width = headers.length;
  return {
    ok: true,
    headers: headers.map((cell) => cell.trim()),
    // Every row gets the heading row's width so columns line up.
    rows: rows.map((cells) => Array.from({ length: width }, (_, i) => (cells[i] ?? "").trim())),
  };
}

/** Lowercase, single-spaced, for matching names typed by hand. */
const nameKey = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

export type RowCheck = { ok: boolean; errors: Partial<Record<ImportField, string>> };

/** The form's error names mapped to the import table's columns. */
const ERROR_FIELD: Record<string, ImportField> = {
  brandId: "brand",
  formId: "form",
  practiceAreaIds: "areas",
  brandEligible: "brandMinQty",
  mrp: "mrp",
  professionalPrice: "professionalPrice",
};

const isField = (name: string): name is ImportField => (IMPORT_FIELDS as readonly string[]).includes(name);

type Lookups = {
  brands: Map<string, number>;
  forms: Map<string, number>;
  areas: Map<string, number>;
  slugs: Set<string>;
};

async function readLookups(): Promise<Lookups> {
  const [brands, categories, products] = await Promise.all([
    db.brand.findMany({ select: { id: true, name: true } }),
    db.category.findMany({ select: { id: true, name: true, kind: true } }),
    db.product.findMany({ select: { slug: true } }),
  ]);
  const keyed = <T extends { id: number; name: string }>(items: T[]) =>
    new Map(items.map((item) => [nameKey(item.name), item.id]));
  return {
    brands: keyed(brands),
    forms: keyed(categories.filter((c) => c.kind === "FORM")),
    areas: keyed(categories.filter((c) => c.kind === "PRACTICE_AREA")),
    slugs: new Set(products.map((p) => p.slug)),
  };
}

/** Money cells may carry ₹ and spaces; the form's own parser handles commas. */
const money = (value: string | undefined) => (value ?? "").replace(/[₹\s]/g, "");

function enumValue(value: string | undefined, allowed: readonly string[], fallback: string): string | null {
  const text = (value ?? "").trim().toUpperCase();
  if (text === "") return fallback;
  return allowed.includes(text) ? text : null;
}

/** The product form's values for a row, or field errors found while resolving names. */
function toFormValues(
  row: ImportRowValues,
  line: ProductImportLine,
  lookups: Lookups,
): { values: Record<string, string>; errors: RowCheck["errors"] } {
  const found: RowCheck["errors"] = {};
  const get = (field: ImportField) => (row[field] ?? "").trim();

  // Build Your Brand products have no brand; only Top Brands rows need one.
  const brandId = line === "brand" ? undefined : lookups.brands.get(nameKey(get("brand")));
  if (line !== "brand" && brandId === undefined) found.brand = get("brand") === "" ? errors.generic : errors.brand;
  const formId = lookups.forms.get(nameKey(get("form")));
  if (formId === undefined) found.form = get("form") === "" ? errors.generic : errors.form;

  const areaIds: number[] = [];
  for (const name of get("areas").split(/[,;|]/).map((part) => part.trim()).filter(Boolean)) {
    const id = lookups.areas.get(nameKey(name));
    if (id === undefined) found.areas = errors.areas;
    else areaIds.push(id);
  }

  const system = enumValue(get("system"), ["AYURVEDA", "UNANI"], "AYURVEDA");
  if (system === null) found.system = errors.system;
  const medicineType = enumValue(get("medicineType"), ["AYURVEDIC", "PATENT"], "AYURVEDIC");
  if (medicineType === null) found.medicineType = errors.medicineType;

  const values: Record<string, string> = {
    name: get("name"),
    slug: get("slug"),
    brandId: String(brandId ?? ""),
    formId: String(formId ?? ""),
    system: system ?? "",
    medicineType: medicineType ?? "",
    packSize: get("packSize"),
    description: get("description"),
    ingredients: get("ingredients"),
    dosage: get("dosage"),
    mrp: money(get("mrp")),
    professionalPrice: money(get("professionalPrice")) || money(get("mrp")),
    gstRate: get("gstRate").replace(/%/g, "") || "5",
    hsnCode: get("hsnCode") || "3004",
    moq: get("moq") || "3",
    sortOrder: "0",
  };
  for (const id of areaIds) values[`area-${id}`] = "on";
  if (truthy(row.active) !== false) values.active = "on";
  if (truthy(row.featured)) values.featured = "on";
  if (line === "brand") {
    values.brandEligible = "on";
    values.brandMinQty = get("brandMinQty");
    values.brandUnitPrice = money(get("brandUnitPrice"));
    values.brandMaxMrp = money(get("brandMaxMrp"));
    values.brandUnitLabel = get("brandUnitLabel");
  }
  return { values, errors: found };
}

/**
 * Checks every row against the product form's rules and the catalogue as
 * it is now (brand, form and area names, web addresses already taken or
 * repeated in the file). Changes nothing.
 */
export async function checkImportRows(rows: ImportRowValues[], line: ProductImportLine) {
  const lookups = await readLookups();
  const seenSlugs = new Set<string>();
  const checks: RowCheck[] = [];
  const inputs: (Parameters<typeof createProduct>[0] | null)[] = [];

  for (const row of rows) {
    const { values, errors: found } = toFormValues(row, line, lookups);
    const result = parseProductForm(values);
    const rowErrors: RowCheck["errors"] = { ...found };
    let input: Parameters<typeof createProduct>[0] | null = null;
    if (!result.success) {
      for (const [name, message] of Object.entries(result.fieldErrors)) {
        const field = ERROR_FIELD[name] ?? (isField(name) ? name : null);
        if (field) rowErrors[field] ??= message;
        else rowErrors.name ??= message;
      }
    } else {
      input = result.data;
      if (lookups.slugs.has(input.slug)) rowErrors.slug = errors.slugTaken;
      else if (seenSlugs.has(input.slug)) rowErrors.slug = errors.duplicateSlug;
      seenSlugs.add(input.slug);
    }
    // A required cell left empty already reports through the form rules;
    // make sure a name-lookup problem alone also blocks the row.
    const ok = Object.keys(rowErrors).length === 0 && input !== null;
    checks.push({ ok, errors: rowErrors });
    inputs.push(ok ? input : null);
  }
  return { checks, inputs };
}

export type ApplyResult =
  | { ok: false; error: string; checks?: RowCheck[]; created?: number }
  | { ok: true; created: number };

/**
 * Adds every row as a product. Refused (nothing is added) while any row has
 * a problem. The rows are checked again from the start.
 */
export async function applyImportRows(
  rows: ImportRowValues[],
  line: ProductImportLine,
  actorId: string,
): Promise<ApplyResult> {
  if (rows.length === 0) return { ok: false, error: errors.empty };
  if (rows.length > IMPORT_MAX_ROWS) return { ok: false, error: errors.tooMany };
  const { checks, inputs } = await checkImportRows(rows, line);
  if (checks.some((check) => !check.ok)) return { ok: false, error: errors.save, checks };

  let created = 0;
  for (const [index, input] of inputs.entries()) {
    const result = await createProduct(input!, actorId);
    if (!result.ok) {
      // Rows before this one are already added; report where it stopped.
      const failed: RowCheck[] = checks.map((check, i) =>
        i === index ? { ok: false, errors: { slug: errors.slugTaken, name: errors.save } } : check,
      );
      return { ok: false, error: copy.done.partial(created, rows.length - created), checks: failed, created };
    }
    created += 1;
  }
  return { ok: true, created };
}

export type LookupKind = "brand" | "form" | "area";

/**
 * Adds a brand, form or care area that a file named but the catalogue does
 * not have yet (the admin chose "create"). Returns the stored name; if one
 * with the same name already exists it is reused. A new brand starts with
 * plain defaults the admin can polish later in Brands.
 */
export async function createImportLookup(
  kind: LookupKind,
  rawName: string,
  actorId: string,
): Promise<{ ok: true; id: number; name: string } | { ok: false }> {
  const name = rawName.trim().replace(/\s+/g, " ").slice(0, 80);
  if (name === "") return { ok: false };
  const baseKey = slugify(name).slice(0, 56) || kind;
  const pickKey = async () => {
    for (let n = 0; n < 20; n += 1) {
      const key = n === 0 ? baseKey : `${baseKey}-${n + 1}`;
      const taken =
        kind === "brand"
          ? await db.brand.findUnique({ where: { key }, select: { id: true } })
          : await db.category.findUnique({ where: { key }, select: { id: true } });
      if (!taken) return key;
    }
    return `${baseKey}-${Date.now()}`;
  };
  if (kind === "brand") {
    const existing = await db.brand.findFirst({ select: { id: true, name: true }, where: { name } });
    if (existing) return { ok: true, ...existing };
  } else {
    const existing = await db.category.findFirst({
      select: { id: true, name: true },
      where: { name, kind: kind === "form" ? "FORM" : "PRACTICE_AREA" },
    });
    if (existing) return { ok: true, ...existing };
  }
  const key = await pickKey();
  return db.$transaction(async (tx) => {
    const created =
      kind === "brand"
        ? await tx.brand.create({
            data: {
              key,
              name,
              monogram: name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "B",
              tone: "GREEN",
              eyebrow: "",
              description: "",
              linkLabel: `View ${name} products`,
            },
            select: { id: true, name: true },
          })
        : await tx.category.create({
            data: { key, name, kind: kind === "form" ? "FORM" : "PRACTICE_AREA" },
            select: { id: true, name: true },
          });
    await logAdminAction(tx, {
      actorId,
      action: `${kind === "brand" ? "brand" : "category"}.create`,
      resource: kind === "brand" ? "Brand" : "Category",
      resourceId: created.id,
      changes: createdFields({ name, source: "product import" }),
    });
    return { ok: true as const, ...created };
  });
}
