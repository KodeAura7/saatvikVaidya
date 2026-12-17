"use server";

import { revalidatePath, updateTag } from "next/cache";
import { adminCategories as copy } from "@/content/admin-site";
import {
  bulkDeleteCategories,
  bulkSetCategoriesActive,
  categoryBulkIdsSchema,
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
