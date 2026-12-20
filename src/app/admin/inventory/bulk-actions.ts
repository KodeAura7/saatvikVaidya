"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { inventoryTools } from "@/content/inventory-tools";
import { formValues } from "@/server/admin/form";
import { bulkUpdateStockItems, inventoryIdsSchema, parseInventoryChanges } from "@/server/admin/inventory-bulk";
import { requireAdmin } from "@/server/auth/session";

// Server action for the ticked rows on /admin/inventory/b2c and /b2b. It checks
// the admin session (the "inventory" area) and validates the ids, the scope
// and the fields.

export type InventoryBulkState = { ok: boolean; message: string };

const scopeSchema = z.enum(["b2c", "b2b"]);

export async function bulkUpdateInventoryAction(formData: FormData): Promise<InventoryBulkState> {
  const { user } = await requireAdmin("inventory");
  const ids = inventoryIdsSchema.safeParse(formData.getAll("ids"));
  const scope = scopeSchema.safeParse(formData.get("scope"));
  if (!ids.success) return { ok: false, message: ids.error.issues[0]?.message ?? inventoryTools.bulk.errors.none };
  if (!scope.success) return { ok: false, message: inventoryTools.bulk.errors.generic };
  const changes = parseInventoryChanges(formValues(formData), scope.data);
  if (!changes.ok) return { ok: false, message: changes.error };
  const result = await bulkUpdateStockItems(ids.data, changes.changes, scope.data, user.id);
  revalidatePath("/admin", "layout");
  return { ok: result.updated > 0, message: inventoryTools.bulk.done(result.updated, result.skipped) };
}
