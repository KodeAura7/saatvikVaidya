import "server-only";
import { z } from "zod";
import { brandThemeKeys, MAX_BRAND_VARIANTS, MAX_VARIANT_NAME, toBrandVariants, variantKeyPattern } from "@/lib/brand-theme";
import { brand as brandCopy } from "@/content/brand";
import { MAX_BULK_SAVE, MAX_VARIANT_PRODUCTS, type VariantOption, type VariantProduct } from "@/lib/brand-variants-bulk";
import { db } from "@/server/db";
import { saveProductVariants } from "./catalogue";

// Mass edit of Build Your Brand label variants (names, colours, removals)
// for many products; photos use the single-photo server logic.

/** Every Build Your Brand product (up to a cap) with its variants and photos, and the filter choices. */
export async function listVariantProducts() {
  const rows = await db.product.findMany({
    where: { brandEligible: true, isSample: false },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: MAX_VARIANT_PRODUCTS,
    select: {
      id: true,
      name: true,
      packSize: true,
      system: true,
      form: { select: { key: true, name: true } },
      practiceAreas: { where: { active: true }, select: { key: true } },
      variants: { orderBy: [{ sortOrder: "asc" }, { key: "asc" }], select: { key: true, name: true, style: true } },
      images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, alt: true, variant: true } },
    },
  });
  const products: VariantProduct[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    packSize: row.packSize,
    system: row.system,
    formKey: row.form.key,
    formName: row.form.name,
    areaKeys: row.practiceAreas.map((area) => area.key),
    variants: toBrandVariants(row.variants, brandCopy.customise.themes),
    images: row.images,
  }));
  // Filter choices: the active categories (admin order) that these products use.
  const categories = await db.category.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { key: true, name: true, kind: true },
  });
  const usedForms = new Set(products.map((product) => product.formKey));
  const usedAreas = new Set(products.flatMap((product) => product.areaKeys));
  const forms: VariantOption[] = categories.filter((c) => c.kind === "FORM" && usedForms.has(c.key)).map(({ key, name }) => ({ key, name }));
  const areas: VariantOption[] = categories.filter((c) => c.kind === "PRACTICE_AREA" && usedAreas.has(c.key)).map(({ key, name }) => ({ key, name }));
  return { products, forms, areas };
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
