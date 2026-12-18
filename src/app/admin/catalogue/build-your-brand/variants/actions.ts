"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deleteProductImage } from "@/server/admin/catalogue";
import { saveBulkVariants, type BulkVariantResult } from "@/server/admin/brand-variants-bulk";
import { requireAdmin } from "@/server/auth/session";

const PATH = "/admin/catalogue/build-your-brand/variants";

function afterChange() {
  revalidatePath("/admin", "layout");
  revalidatePath("/products", "layout");
  revalidatePath("/launch", "layout");
}

/** Saves the changed products' variants (JSON text of the staged lists). */
export async function saveBulkVariantsAction(
  payload: string,
): Promise<{ ok: true; results: BulkVariantResult[] } | { ok: false }> {
  const { user } = await requireAdmin("catalogue", PATH);
  let input: unknown;
  try {
    input = JSON.parse(payload);
  } catch {
    return { ok: false };
  }
  const result = await saveBulkVariants(input, user.id);
  if (result.ok) afterChange();
  return result;
}

/** Deletes one photo; false when it is already gone. */
export async function deleteVariantPhotoAction(rawId: number): Promise<boolean> {
  const { user } = await requireAdmin("catalogue", PATH);
  const id = z.number().int().positive().safeParse(rawId);
  if (!id.success) return false;
  const result = await deleteProductImage(id.data, user.id);
  if (result) afterChange();
  return result !== null;
}
