import { brandFormGroups } from "@/lib/brand";
import { db } from "@/server/db";

// The "Categories" rail of the Top Brands catalogue and of Build Your Brand.
// The v10 groups (Tablets & capsules, Liquids...) are kept, but only count
// the product forms the admin has switched on for the page. Any other active
// product form the admin has created gets a row of its own, so a new
// category shows up without a code change.

export type RailPage = "topBrands" | "buildBrand";

export type FormCategory = { key: string; name: string };
export type RailGroup = { key: string; name: string; count: number };

/** Active product forms the admin lists on this page, in admin order. */
export async function readRailForms(page: RailPage): Promise<FormCategory[]> {
  return db.category.findMany({
    where: {
      kind: "FORM",
      active: true,
      ...(page === "topBrands" ? { showInTopBrands: true } : { showInBuildBrand: true }),
    },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { key: true, name: true },
  });
}

const grouped = new Set<string>(brandFormGroups.flatMap((group) => group.forms));

/** Rail rows with counts: the v10 groups first, then the forms that belong to no group. */
export function buildRail(forms: FormCategory[], rows: { formKey: string }[]): RailGroup[] {
  const listed = new Set(forms.map((form) => form.key));
  const countOf = (keys: ReadonlySet<string>) => rows.filter((row) => keys.has(row.formKey)).length;
  const groups = brandFormGroups.flatMap((group) => {
    const count = countOf(new Set(group.forms.filter((key) => listed.has(key))));
    return count > 0 ? [{ key: group.key, name: group.label, count }] : [];
  });
  const own = forms
    .filter((form) => !grouped.has(form.key))
    .flatMap((form) => {
      const count = countOf(new Set([form.key]));
      return count > 0 ? [{ key: form.key, name: form.name, count }] : [];
    });
  return [...groups, ...own];
}

/** The form keys a rail filter stands for (a group, or one form), or undefined if it isn't a rail row. */
export function railFormKeys(rail: RailGroup[], forms: FormCategory[], filter: string | undefined): string[] | undefined {
  if (!filter || !rail.some((row) => row.key === filter)) return undefined;
  const group = brandFormGroups.find((g) => g.key === filter);
  if (!group) return [filter];
  const listed = new Set(forms.map((form) => form.key));
  return group.forms.filter((key) => listed.has(key));
}
