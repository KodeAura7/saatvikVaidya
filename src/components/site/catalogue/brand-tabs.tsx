import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { catalogueHref } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import type { CatalogueFilters, FacetOption } from "@/server/catalogue/products";
import { filterParams } from "./active-filters";

/**
 * UI v3 brand tabs (client's v10 Top Brands): "All brands" and one tab per
 * brand, above the filter bar. They set the same `brand` filter as the
 * dropdown and keep the other filters, so the URL stays the single source.
 */
export function BrandTabs({
  brands,
  filters,
}: {
  brands: FacetOption[];
  filters: CatalogueFilters;
}) {
  if (brands.length === 0) return null;
  const params = filterParams(filters);
  const tab = (key: string | undefined, label: string) => {
    const current = filters.brand === key;
    return (
      <li key={key ?? "all"} className="shrink-0">
        <Link
          href={catalogueHref({ ...params, brand: key })}
          aria-current={current ? "true" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-md px-4 text-small font-bold whitespace-nowrap transition",
            current
              ? "bg-orange-strong text-white"
              : "text-muted hover:bg-brand-soft hover:text-brand",
          )}
        >
          {label}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label={copy.listing.brandTabsLabel} className="mb-5">
      <ul className="flex w-fit max-w-full scrollbar-none gap-1 overflow-x-auto rounded-lg border border-line bg-surface p-1">
        {tab(undefined, copy.listing.allBrands)}
        {brands.map((brand) => tab(brand.key, brand.name))}
      </ul>
    </nav>
  );
}
