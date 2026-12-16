import "server-only";
import { z } from "zod";
import { medicineTypes, productSystems } from "@/lib/catalogue";
import { db } from "@/server/db";
import { diffFields, logAdminAction } from "./audit";
import type { ProductLine } from "./catalogue";

// In-table editing on the admin catalogue list: change the form, category
// (system for Top brands, medicine type for Build Your Brand) and practice
// areas of several products, then save them together. Each product is its own
// transaction with its own audit entry, so one failure doesn't stop the rest.
// Callers check the admin session first.

export const INLINE_MAX_ROWS = 200;

const id = z.number().int().positive().max(2_147_483_647);

export const inlineRowsSchema = z
  .array(
    z.object({
      id,
      formId: id.optional(),
      /** AYURVEDA / UNANI on Top brands, AYURVEDIC / PATENT on Build Your Brand. */
      category: z.enum([...productSystems, ...medicineTypes]).optional(),
      areaIds: z.array(id).max(50).optional(),
    }),
  )
  .min(1)
  .max(INLINE_MAX_ROWS);

export type InlineRow = z.infer<typeof inlineRowsSchema>[number];

export type InlineResult = { saved: number[]; failed: number[] };

/** Saves each row's changed fields; ids that couldn't be saved come back in `failed`. */
export async function inlineUpdateProducts(
  rows: InlineRow[],
  line: ProductLine,
  actorId: string,
): Promise<InlineResult> {
  const saved: number[] = [];
  const failed: number[] = [];
  const seen = new Set<number>();
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const ok = await db.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: row.id, brandEligible: line === "brand" },
        include: {
          practiceAreas: { select: { id: true }, orderBy: { id: "asc" } },
        },
      });
      if (!product) return false;
      const data: Record<string, unknown> = {};
      const areaIds = row.areaIds
        ? [...new Set(row.areaIds)].sort((a, b) => a - b)
        : undefined;
      if (row.formId !== undefined) {
        const form = await tx.category.findFirst({
          where: { id: row.formId, kind: "FORM" },
          select: { id: true },
        });
        if (!form) return false;
        data.formId = row.formId;
      }
      if (row.category !== undefined) {
        const allowed: readonly string[] =
          line === "brand" ? medicineTypes : productSystems;
        if (!allowed.includes(row.category)) return false;
        data[line === "brand" ? "medicineType" : "system"] = row.category;
      }
      if (areaIds) {
        const count = await tx.category.count({
          where: { id: { in: areaIds }, kind: "PRACTICE_AREA" },
        });
        if (count !== areaIds.length) return false;
      }
      const before: Record<string, unknown> = {
        formId: product.formId,
        system: product.system,
        medicineType: product.medicineType,
        practiceAreaIds: product.practiceAreas.map((a) => a.id).join(","),
      };
      const after: Record<string, unknown> = { ...data };
      if (areaIds) after.practiceAreaIds = areaIds.join(",");
      const changes = diffFields(before, after);
      if (Object.keys(changes).length === 0) return true;
      await tx.product.update({
        where: { id: row.id },
        data: {
          ...data,
          ...(areaIds
            ? {
                practiceAreas: {
                  set: areaIds.map((areaId) => ({ id: areaId })),
                },
              }
            : {}),
        },
      });
      await logAdminAction(tx, {
        actorId,
        action: "product.update",
        resource: "Product",
        resourceId: row.id,
        changes,
      });
      return true;
    });
    (ok ? saved : failed).push(row.id);
  }
  return { saved, failed };
}
