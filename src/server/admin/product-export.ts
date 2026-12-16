import "server-only";
import { paiseToRupeeInput } from "@/lib/format";
import { db } from "@/server/db";
import { logAdminAction } from "./audit";
import type { ProductLine } from "./catalogue";
import { MAX_EXPORT_ROWS } from "./export";

// CSV export of one product line with every field the product CSV import
// reads, under headings the import's column guesser matches, so the file can
// be imported on another environment as it is. Extra columns (sort order,
// tiers, sizes) are for reference; the import leaves them out. Not formula-
// guarded (unlike the orders export) so text round-trips exactly; the file
// is for the admin's own catalogue data.

const HEADER = [
  "name", "brand", "form", "areas", "packSize", "mrp", "professionalPrice", "gstRate", "hsnCode", "moq",
  "description", "ingredients", "dosage", "system", "medicineType", "slug", "active", "featured", "comingSoon",
  "brandMinQty", "brandUnitPrice", "brandUnitLabel", "brandMaxMrp",
  "sortOrder", "bulkTiers", "brandTiers", "sizeOf",
] as const;

const cell = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const tierText = (tiers: { minQuantity: number; pricePaise: number }[]) =>
  [...tiers]
    .sort((a, b) => a.minQuantity - b.minQuantity)
    .map((t) => `${t.minQuantity}:${paiseToRupeeInput(t.pricePaise)}`)
    .join(";");

export async function productsCsv(line: ProductLine, actorId: string) {
  const products = await db.product.findMany({
    where: { brandEligible: line === "brand" },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    take: MAX_EXPORT_ROWS,
    include: {
      brand: { select: { name: true } },
      form: { select: { name: true } },
      practiceAreas: { select: { name: true }, orderBy: { id: "asc" } },
      bulkTiers: true,
      brandTiers: true,
      sizeOf: { select: { slug: true } },
    },
  });
  const rows = products.map((p) => [
    p.name, p.brand?.name, p.form.name, p.practiceAreas.map((a) => a.name).join(", "), p.packSize,
    p.mrpPaise > 0 ? paiseToRupeeInput(p.mrpPaise) : "", p.professionalPricePaise > 0 ? paiseToRupeeInput(p.professionalPricePaise) : "", p.gstRate, p.hsnCode, p.moq,
    p.description, p.ingredients, p.dosage, p.system, p.medicineType, p.slug,
    p.active ? "yes" : "no", p.featured ? "yes" : "no", p.comingSoon ? "yes" : "no",
    p.brandMinQty,
    p.brandUnitPricePaise === null ? null : paiseToRupeeInput(p.brandUnitPricePaise),
    p.brandUnitLabel,
    p.brandMaxMrpPaise === null ? null : paiseToRupeeInput(p.brandMaxMrpPaise),
    p.sortOrder, tierText(p.bulkTiers), tierText(p.brandTiers), p.sizeOf?.slug,
  ]);
  const csv = `﻿${[HEADER as readonly string[], ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
  await db.$transaction((tx) =>
    logAdminAction(tx, {
      actorId,
      action: "export.products",
      resource: "Product",
      resourceId: line,
      changes: { rows: { from: null, to: rows.length } },
    }),
  );
  const date = new Date().toISOString().slice(0, 10);
  return { csv, rows: rows.length, fileName: `products-${line === "brand" ? "build-your-brand" : "top-brands"}-${date}.csv` };
}
