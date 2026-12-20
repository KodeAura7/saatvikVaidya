"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { inventoryTools } from "@/content/inventory-tools";
import { INVENTORY_IMPORT_MAX_BYTES, runInventoryImport, type InventoryImportResult } from "@/server/admin/inventory-io";
import { requireAdmin } from "@/server/auth/session";

// Server actions for /admin/inventory/import. Each checks the admin session
// (inventory area) and validates the scope and the file.

const PATH = "/admin/inventory/import";
const errors = inventoryTools.import.errors;
const scopeSchema = z.enum(["b2c", "b2b"]);

async function run(formData: FormData, apply: boolean): Promise<InventoryImportResult> {
  const { user } = await requireAdmin("inventory", PATH);
  const scope = scopeSchema.safeParse(formData.get("scope"));
  if (!scope.success) return { ok: false, error: errors.scope };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: errors.file };
  if (file.size > INVENTORY_IMPORT_MAX_BYTES) return { ok: false, error: errors.tooLarge };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return { ok: false, error: errors.encoding };
  }
  const result = await runInventoryImport(scope.data, text, user.id, apply);
  if (result.ok && result.applied) {
    revalidatePath("/admin", "layout");
    revalidatePath("/products", "layout");
    revalidatePath("/launch");
  }
  return result;
}

/** Checks every row of the file. Changes nothing. */
export async function checkInventoryImportAction(formData: FormData): Promise<InventoryImportResult> {
  return run(formData, false);
}

/** Checks the file again and, if every row is fine, makes the changes. */
export async function applyInventoryImportAction(formData: FormData): Promise<InventoryImportResult> {
  return run(formData, true);
}
