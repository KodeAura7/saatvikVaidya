"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { productBulk as copy } from "@/content/product-bulk";
import { formValues } from "@/server/admin/form";
import {
  bulkDeleteProducts,
  bulkIdsSchema,
  bulkUpdateProducts,
  parseBulkChanges,
} from "@/server/admin/product-bulk";
import { requireAdmin } from "@/server/auth/session";

// Server actions for the ticked products on /admin/catalogue and
// /admin/catalogue/build-your-brand. Each checks the admin session and
// validates the ids, the line and the fields.

export type BulkState = { ok: boolean; message: string };

const lineSchema = z.enum(["top", "brand"]);

function read(formData: FormData) {
  const ids = bulkIdsSchema.safeParse(formData.getAll("ids"));
  const line = lineSchema.safeParse(formData.get("line"));
  return ids.success && line.success
    ? ({ ok: true, ids: ids.data, line: line.data } as const)
    : ({ ok: false, message: ids.success ? copy.errors.generic : (ids.error.issues[0]?.message ?? copy.errors.none) } as const);
}

function refresh() {
  revalidatePath("/admin", "layout");
  revalidatePath("/products");
  revalidatePath("/launch");
}

export async function bulkUpdateAction(formData: FormData): Promise<BulkState> {
  const { user } = await requireAdmin("catalogue");
  const input = read(formData);
  if (!input.ok) return { ok: false, message: input.message };
  const changes = parseBulkChanges(formValues(formData), input.line);
  if (!changes.ok) return { ok: false, message: changes.error };
  const result = await bulkUpdateProducts(input.ids, changes.changes, input.line, user.id);
  if (!result.ok) return { ok: false, message: result.error };
  refresh();
  return { ok: true, message: copy.done.updated(result.result.updated, result.result.skipped) };
}

export async function bulkDeleteAction(formData: FormData): Promise<BulkState> {
  const { user } = await requireAdmin("catalogue");
  const input = read(formData);
  if (!input.ok) return { ok: false, message: input.message };
  const result = await bulkDeleteProducts(input.ids, input.line, user.id);
  refresh();
  return { ok: result.deleted > 0, message: copy.done.deleted(result.deleted, result.blocked) };
}
