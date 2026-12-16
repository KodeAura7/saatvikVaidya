"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { productInline as copy } from "@/content/product-inline";
import {
  inlineRowsSchema,
  inlineUpdateProducts,
} from "@/server/admin/product-inline";
import { requireAdmin } from "@/server/auth/session";

// Saves the edits made in the catalogue table (form, category, practice areas).

export type InlineState = {
  ok: boolean;
  message: string;
  saved: number[];
  failed: number[];
};

export async function inlineUpdateAction(
  line: unknown,
  rows: unknown,
): Promise<InlineState> {
  const { user } = await requireAdmin("catalogue");
  const parsedLine = z.enum(["top", "brand"]).safeParse(line);
  const parsedRows = inlineRowsSchema.safeParse(rows);
  if (!parsedLine.success || !parsedRows.success) {
    return { ok: false, message: copy.errors.invalid, saved: [], failed: [] };
  }
  const result = await inlineUpdateProducts(
    parsedRows.data,
    parsedLine.data,
    user.id,
  );
  if (result.saved.length > 0) {
    revalidatePath("/admin", "layout");
    revalidatePath("/products");
    revalidatePath("/launch");
  }
  return {
    ok: result.failed.length === 0,
    message:
      result.failed.length === 0
        ? copy.saved(result.saved.length)
        : copy.partial(result.saved.length, result.failed.length),
    ...result,
  };
}
