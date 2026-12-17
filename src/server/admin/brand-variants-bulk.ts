import "server-only";
import { z } from "zod";
import { brandThemeKeys, MAX_BRAND_VARIANTS, MAX_VARIANT_NAME, toBrandVariants, variantKeyPattern } from "@/lib/brand-theme";
import { brand as brandCopy } from "@/content/brand";
import { MAX_BULK_SAVE, VARIANT_PAGE_SIZE, type VariantProduct } from "@/lib/brand-variants-bulk";
import { db } from "@/server/db";
import { saveProductVariants } from "./catalogue";

// Mass edit of Build Your Brand label variants (names, colours, removals)
// for many products; photos use the single-photo server logic.

/** One page of Build Your Brand products, with their variants and photos. */
export async function listVariantProducts(options: { q: string; page: number }) {
  const where = {
    brandEligible: true,
    isSample: false,
    ...(options.q && { name: { contains: options.q } }),
  };
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (options.page - 1) * VARIANT_PAGE_SIZE,
      take: VARIANT_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        packSize: true,
        variants: { orderBy: [{ sortOrder: "asc" }, { key: "asc" }], select: { key: true, name: true, style: true } },
        images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, alt: true, variant: true } },
      },
    }),
  ]);
  const products: VariantProduct[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    packSize: row.packSize,
    variants: toBrandVariants(row.variants, brandCopy.customise.themes),
    images: row.images,
  }));
  return { products, total, pageCount: Math.max(1, Math.ceil(total / VARIANT_PAGE_SIZE)) };
}

const changeSchema = z.object({
  productId: z.number().int().positive(),
  variants: z
    .array(
      z.object({
        key: z.string().regex(variantKeyPattern),
        name: z.string().trim().min(1).max(MAX_VARIANT_NAME),
        style: z.enum(brandThemeKeys),
      }),
    )
    .min(1)
    .max(MAX_BRAND_VARIANTS),
});
export const bulkChangesSchema = z.array(changeSchema).min(1).max(MAX_BULK_SAVE);

export type BulkVariantResult = { productId: number; status: "ok" | "invalid" | "notFound" | "stale" };

/** Saves each product's full variant list, one product at a time. */
export async function saveBulkVariants(
  input: unknown,
  actorId: string,
): Promise<{ ok: true; results: BulkVariantResult[] } | { ok: false }> {
  const parsed = bulkChangesSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const results: BulkVariantResult[] = [];
  for (const change of parsed.data) {
    const names = change.variants.map((variant) => variant.name.toLowerCase());
    const keys = change.variants.map((variant) => variant.key);
    if (new Set(names).size !== names.length || new Set(keys).size !== keys.length) {
      results.push({ productId: change.productId, status: "invalid" });
      continue;
    }
    const saved = await saveProductVariants(change.productId, change.variants, actorId);
    if (!saved) results.push({ productId: change.productId, status: "notFound" });
    else if ("error" in saved) results.push({ productId: change.productId, status: "stale" });
    else results.push({ productId: change.productId, status: "ok" });
  }
  return { ok: true, results };
}
