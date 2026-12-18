import Link from "next/link";
import { X } from "lucide-react";
import { catalogue as copy } from "@/content/catalogue";
import { catalogueHref } from "@/lib/catalogue";
import type { CatalogueFacets, CatalogueFilters } from "@/server/catalogue/products";

type FilterName = "q" | "form" | "brand" | "system" | "pack";

/** The filters' URL values (page dropped, default sort left out). */
export function filterParams(filters: CatalogueFilters) {
  return {
    q: filters.q,
    form: filters.form,
    area: filters.area,
    brand: filters.brand,
    system: filters.system,
    pack: filters.pack,
    sort: filters.sort === "featured" ? undefined : filters.sort,
  };
}

/** How many of search, form, area and brand are set. */
export function activeFilterCount(filters: CatalogueFilters): number {
  return (["q", "form", "brand", "system", "pack"] as const).filter((name) => filters[name]).length + filters.area.length;
}

/** A removable chip per filter in use; each link drops that one filter. */
export function ActiveFilters({
  filters,
  facets,
}: {
  filters: CatalogueFilters;
  facets: CatalogueFacets;
}) {
  const nameOf = (options: { key: string; name: string }[], key?: string) =>
    options.find((option) => option.key === key)?.name;
  const params = filterParams(filters);
  const filterChips = (
    [
      ["q", filters.q && copy.filters.search(filters.q)],
      ["form", nameOf(facets.formGroups, filters.form) ?? nameOf(facets.forms, filters.form)],
      ["system", filters.system && copy.filters.systems[filters.system]],
      ["pack", filters.pack],
      ["brand", nameOf(facets.brands, filters.brand)],
    ] as [FilterName, string | undefined][]
  )
    .filter((chip): chip is [FilterName, string] => Boolean(chip[1]))
    .map(([name, label]) => ({ id: name, label, href: catalogueHref({ ...params, [name]: undefined }) }));
  // One chip per care area; each drops only that area.
  const areaChips = filters.area.map((key) => ({
    id: `area-${key}`,
    label: nameOf(facets.careAreas, key) ?? nameOf(facets.areas, key) ?? key,
    href: catalogueHref({ ...params, area: filters.area.filter((other) => other !== key) }),
  }));
  const chips = [...filterChips, ...areaChips];
  if (chips.length === 0) return null;

  return (
    <ul aria-label={copy.filters.active} className="flex flex-wrap gap-2">
      {chips.map(({ id, label, href }) => (
        <li key={id}>
          <Link
            href={href}
            aria-label={copy.filters.remove(label)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-brand bg-brand-soft px-3 text-sm font-bold text-brand transition hover:bg-surface"
          >
            {label}
            <X aria-hidden className="size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
