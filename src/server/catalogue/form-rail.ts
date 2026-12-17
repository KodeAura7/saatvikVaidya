import { db } from "@/server/db";

// The "Categories" rail of the Top Brands catalogue and of Build Your Brand.
// Built only from the categories the admin has switched on for the page.

export type RailPage = "topBrands" | "buildBrand";

export type FormCategory = { key: string; name: string; icon?: string | null };
export type RailGroup = { key: string; name: string; count: number; icon: string | null };

/** Active product forms the admin lists on this page, in admin order. */
export async function readRailForms(page: RailPage): Promise<FormCategory[]> {
  return db.category.findMany({
    where: {
      kind: "FORM",
      active: true,
      ...(page === "topBrands" ? { showInTopBrands: true } : { showInBuildBrand: true }),
    },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { key: true, name: true, icon: true },
  });
}

/** One rail row per category the admin lists on the page, in admin order, skipping empty ones. */
export function buildRail(forms: FormCategory[], rows: { formKey: string }[]): RailGroup[] {
  return forms.flatMap((form) => {
    const count = rows.filter((row) => row.formKey === form.key).length;
    return count > 0 ? [{ key: form.key, name: form.name, count, icon: form.icon ?? null }] : [];
  });
}

/** The form keys a rail filter stands for, or undefined if it isn't a rail row. */
export function railFormKeys(rail: RailGroup[], _forms: FormCategory[], filter: string | undefined): string[] | undefined {
  if (!filter || !rail.some((row) => row.key === filter)) return undefined;
  return [filter];
}
