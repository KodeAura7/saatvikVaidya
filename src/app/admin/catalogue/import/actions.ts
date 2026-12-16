"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { productImport as copy } from "@/content/product-import";
import { IMPORT_FIELDS, IMPORT_MAX_BYTES, IMPORT_MAX_ROWS } from "@/lib/product-import";
import {
  applyImportRows,
  checkImportRows,
  createImportLookup,
  readImportCsv,
  type RowCheck,
} from "@/server/admin/product-import";
import { readProductFormOptions } from "@/server/admin/catalogue";
import { requireAdmin } from "@/server/auth/session";

// Server actions for /admin/catalogue/import. Each checks the admin session
// (catalogue area) and validates what it receives.

const PATH = "/admin/catalogue/import";

export type ReadState =
  | { ok: true; headers: string[]; rows: string[][] }
  | { ok: false; error: string };

/** Reads the uploaded CSV into headings and rows. Changes nothing. */
export async function readImportFileAction(formData: FormData): Promise<ReadState> {
  await requireAdmin("catalogue", PATH);
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: copy.errors.file };
  if (file.size > IMPORT_MAX_BYTES) return { ok: false, error: copy.errors.tooLarge };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return { ok: false, error: copy.errors.encoding };
  }
  return readImportCsv(text);
}

const cell = z.string().max(5000);
const rowsSchema = z
  .array(z.object(Object.fromEntries(IMPORT_FIELDS.map((field) => [field, cell.optional()]))))
  .max(IMPORT_MAX_ROWS);
const lineSchema = z.enum(["top", "brand"]);

export type LookupOption = { id: number; name: string };

export type CheckState =
  | {
      ok: true;
      checks: RowCheck[];
      /** The catalogue's brands, forms and care areas as they are right now. */
      options: { brands: LookupOption[]; forms: LookupOption[]; areas: LookupOption[] };
    }
  | { ok: false; error: string };

/** Checks the table's rows. Changes nothing. */
export async function checkImportAction(rows: unknown, line: unknown): Promise<CheckState> {
  await requireAdmin("catalogue", PATH);
  const parsedRows = rowsSchema.safeParse(rows);
  const parsedLine = lineSchema.safeParse(line);
  if (!parsedRows.success || !parsedLine.success) return { ok: false, error: copy.errors.session };
  // Read the lists fresh on every check, so brands and categories added in
  // another tab show up in the dropdowns without reloading this page.
  const [{ checks }, fresh] = await Promise.all([
    checkImportRows(parsedRows.data, parsedLine.data),
    readProductFormOptions(),
  ]);
  const pick = (items: { id: number; name: string }[]) => items.map(({ id, name }) => ({ id, name }));
  return {
    ok: true,
    checks,
    options: { brands: pick(fresh.brands), forms: pick(fresh.forms), areas: pick(fresh.areas) },
  };
}

export type ApplyState =
  | { ok: true; created: number }
  | { ok: false; error: string; checks?: RowCheck[]; created?: number };

/** Adds the table's rows as products (nothing is added while any row has a problem). */
export async function applyImportAction(rows: unknown, line: unknown): Promise<ApplyState> {
  const { user } = await requireAdmin("catalogue", PATH);
  const parsedRows = rowsSchema.safeParse(rows);
  const parsedLine = lineSchema.safeParse(line);
  if (!parsedRows.success || !parsedLine.success) return { ok: false, error: copy.errors.session };
  const result = await applyImportRows(parsedRows.data, parsedLine.data, user.id);
  if (result.ok || (result.created ?? 0) > 0) {
    revalidatePath("/admin", "layout");
    revalidatePath("/products");
    revalidatePath("/launch");
  }
  return result;
}

const lookupSchema = z.object({ kind: z.enum(["brand", "form", "area"]), name: z.string().trim().min(1).max(80) });

export type LookupState = { ok: true; id: number; name: string } | { ok: false; error: string };

/** Adds a brand, form or care area the file named but the catalogue lacks. */
export async function createLookupAction(kind: unknown, name: unknown): Promise<LookupState> {
  const { user } = await requireAdmin("catalogue", PATH);
  const parsed = lookupSchema.safeParse({ kind, name });
  if (!parsed.success) return { ok: false, error: copy.errors.session };
  const result = await createImportLookup(parsed.data.kind, parsed.data.name, user.id);
  if (!result.ok) return { ok: false, error: copy.errors.session };
  revalidatePath("/admin", "layout");
  return result;
}
