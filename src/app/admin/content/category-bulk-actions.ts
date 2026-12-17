"use server";

import { revalidatePath, updateTag } from "next/cache";
import { adminCategories as copy } from "@/content/admin-site";
import {
  bulkDeleteCategories,
  bulkSetCategoriesActive,
  categoryBulkIdsSchema,
  categoryInlineRowsSchema,
  inlineUpdateCategories,
} from "@/server/admin/category-list";
import { requireAdmin } from "@/server/auth/session";
import { contentTags } from "@/server/content/cache";

// Server actions for the ticked rows of /admin/content/categories. Each
// checks the admin session and validates the ids.

export type CategoryBulkState = { ok: boolean; message: string };

function readIds(formData: FormData) {
  const ids = categoryBulkIdsSchema.safeParse(formData.getAll("ids"));
  return ids.success ? ids.data : null;
}

function refresh() {
  updateTag(contentTags.home);
  revalidatePath("/", "layout");
}

export async function bulkCategoryVisibilityAction(
  active: boolean,
  formData: FormData,
): Promise<CategoryBulkState> {
  const { user } = await requireAdmin("content");
  const ids = readIds(formData);
  if (!ids) return { ok: false, message: copy.bulk.none };
  const changed = await bulkSetCategoriesActive(ids, active, user.id);
  refresh();
  return { ok: true, message: active ? copy.bulk.shown(changed) : copy.bulk.hidden(changed) };
}

export async function bulkDeleteCategoriesAction(formData: FormData): Promise<CategoryBulkState> {
  const { user } = await requireAdmin("content");
  const ids = readIds(formData);
  if (!ids) return { ok: false, message: copy.bulk.none };
  const result = await bulkDeleteCategories(ids, user.id);
  refresh();
  return { ok: result.deleted > 0, message: copy.bulk.deleted(result.deleted, result.blocked) };
}

export type CategoryInlineState = { ok: boolean; message: string; saved: number[]; failed: number[] };

/** Saves the edits made in the categories table. */
export async function inlineUpdateCategoriesAction(rows: unknown): Promise<CategoryInlineState> {
  const { user } = await requireAdmin("content");
  const parsed = categoryInlineRowsSchema.safeParse(rows);
  if (!parsed.success) return { ok: false, message: copy.inline.invalid, saved: [], failed: [] };
  const result = await inlineUpdateCategories(parsed.data, user.id);
  if (result.saved.length > 0) refresh();
  return {
    ok: result.failed.length === 0,
    message: result.failed.length === 0 ? copy.inline.saved(result.saved.length) : copy.inline.partial(result.saved.length, result.failed.length),
    ...result,
  };
}
