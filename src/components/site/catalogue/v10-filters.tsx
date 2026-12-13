import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { catalogueHref, catalogueSorts, productSystems } from "@/lib/catalogue";
import type { CatalogueFacets, CatalogueFilters } from "@/server/catalogue/products";
import { filterParams } from "./active-filters";

const v3 = copy.v3;

/** Brand tabs (`.svs-tablist`): links that set the `brand` filter. */
export function V10BrandTabs({ facets, filters }: { facets: CatalogueFacets; filters: CatalogueFilters }) {
  const params = filterParams(filters);
  const tab = (key: string | undefined, label: string) => (
    <Link
      key={key ?? "all"}
      href={catalogueHref({ ...params, brand: key })}
      aria-current={filters.brand === key ? "true" : undefined}
    >
      {label}
    </Link>
  );
  return (
    <section className="svs-picker">
      <nav className="svs-tablist" aria-label={copy.listing.brandTabsLabel}>
        {tab(undefined, copy.listing.allBrands)}
        {facets.brands.map((brand) => tab(brand.key, brand.name))}
      </nav>
    </section>
  );
}

/** Product-form rail (`.svs-rail`): links that set the `form` filter. */
export function V10FormRail({ facets, filters }: { facets: CatalogueFacets; filters: CatalogueFilters }) {
  const params = filterParams(filters);
  const item = (key: string | undefined, label: string, tone: string) => (
    <Link
      key={key ?? "all"}
      className="svs-railbtn sv-side-item"
      href={catalogueHref({ ...params, form: key })}
      aria-current={filters.form === key ? "true" : undefined}
    >
      <span className="sv-side-icon" data-side-tone={tone} aria-hidden>
        <svg className="ac-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {key === undefined ? (
            <>
              <rect x="3" y="3" width="7" height="7" rx="1.8" />
              <rect x="14" y="3" width="7" height="7" rx="1.8" />
              <rect x="3" y="14" width="7" height="7" rx="1.8" />
              <rect x="14" y="14" width="7" height="7" rx="1.8" />
            </>
          ) : (
            <>
              <path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z" />
              <path d="m8.3 8.3 7.4 7.4" />
            </>
          )}
        </svg>
      </span>
      <span className="sv-side-label">{label}</span>
    </Link>
  );
  return (
    <aside className="svs-rail" aria-label={copy.filters.formsLabel}>
      <h3>{v3.categories}</h3>
      <div>
        {item(undefined, v3.allForms, "all")}
        {facets.forms.map((form) => item(form.key, form.name, "tabs"))}
      </div>
    </aside>
  );
}

/**
 * The filter form: a plain GET form so the URL holds the filters. Search sits
 * in the directory head, the selects in the sort strip.
 */
export function V10FilterForm({
  facets,
  filters,
}: {
  facets: CatalogueFacets;
  filters: CatalogueFilters;
}) {
  const key = [filters.form, filters.area, filters.brand, filters.system, filters.sort, filters.q].join("|");
  const select = (
    name: "brand" | "form" | "area",
    label: string,
    all: string,
    options: { key: string; name: string }[],
  ) =>
    options.length > 0 && (
      <label className="svs-sort svs-select">
        <span className="sr-only">{label}</span>
        <select name={name} aria-label={label} defaultValue={filters[name] ?? ""}>
          <option value="">{all}</option>
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
    );
  return (
    <form key={key} action="/products" method="get" aria-label={copy.filters.label} className="svs-filterform">
      <div className="svs-directoryhead">
        <div>
          <small>{v3.browse}</small>
          <h2 id="catalogue-results">{v3.allBrandsTitle}</h2>
        </div>
        <label className="svs-search">
          <svg className="ac-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" />
          </svg>
          <input
            type="search"
            name="q"
            maxLength={100}
            aria-label={copy.filters.searchLabel}
            placeholder={v3.searchPlaceholder}
            defaultValue={filters.q ?? ""}
          />
        </label>
      </div>
      <div className="svs-strip" role="group" aria-label={copy.filters.label}>
        {select("brand", copy.filters.brand, copy.filters.allBrands, facets.brands)}
        {select("form", copy.filters.form, copy.filters.allProductForms, facets.forms)}
        {select("area", copy.filters.area, copy.filters.allAreas, facets.areas)}
        <label className="svs-sort svs-select">
          <span className="sr-only">{copy.filters.system}</span>
          <select name="system" aria-label={copy.filters.system} defaultValue={filters.system ?? ""}>
            <option value="">{copy.filters.allSystems}</option>
            {productSystems.map((k) => (
              <option key={k} value={k}>
                {copy.filters.systems[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="svs-sort">
          <span>{v3.sortLabel}</span>
          <select name="sort" aria-label={copy.filters.sort} defaultValue={filters.sort}>
            {catalogueSorts.map((s) => (
              <option key={s} value={s}>
                {copy.filters.sorts[s]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="svs-apply">
          {v3.apply}
        </button>
      </div>
    </form>
  );
}
