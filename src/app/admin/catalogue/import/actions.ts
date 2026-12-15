"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { productImport as copy } from "@/content/product-import";
import { IMPORT_FIELDS, IMPORT_MAX_BYTES, IMPORT_MAX_ROWS } from "@/lib/product-import";
import {
  applyImportRows,
  checkImportRows,
  readImportCsv,
  type RowCheck,
} from "@/server/admin/product-import";
import { requireAdmin } from "@/server/auth/session";

// Server actions for /admin/catalogue/import. Each checks the admin session
// (catalogue area) and validates what it receives.

const AREA = "catalogue" as const;
const PATH = "/admin/catalogue/import";

export type ReadState =
  | { ok: true; headers: string[]; rows: string[][] }
  | { ok: false; error: string };

/** Reads the uploaded CSV into headings and rows. Changes nothing. */
export async function readImportFileAction(formData: FormData): Promise<ReadState> {
  await requireAdmin(AREA, PATH);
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

export type CheckState =
  | { ok: true; checks: RowCheck[] }
  | { ok: false; error: string };

/** Checks the table's rows. Changes nothing. */
export async function checkImportAction(rows: unknown, line: unknown): Promise<CheckState> {
  await requireAdmin(AREA, PATH);
  const parsedRows = rowsSchema.safeParse(rows);
  const parsedLine = lineSchema.safeParse(line);
  if (!parsedRows.success || !parsedLine.success) return { ok: false, error: copy.errors.session };
  const { checks } = await checkImportRows(parsedRows.data, parsedLine.data);
  return { ok: true, checks };
}

export type ApplyState =
  | { ok: true; created: number }
  | { ok: false; error: string; checks?: RowCheck[]; created?: number };

/** Adds the table's rows as products (nothing is added while any row has a problem). */
export async function applyImportAction(rows: unknown, line: unknown): Promise<ApplyState> {
  const { user } = await requireAdmin(AREA, PATH);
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
