import { SubmitOnClear } from "@/components/site/submit-on-clear";
import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { catalogueHref, catalogueSorts } from "@/lib/catalogue";
import type { CatalogueFacets, CatalogueFilters } from "@/server/catalogue/products";
import { AutoSubmitSelect } from "@/components/site/brand/auto-submit-select";
import { filterParams } from "./active-filters";
import { RailLink } from "./rail-link";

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

/** Product-form rail (`.svs-rail`): the v10 form groups with counts, links that set the `form` filter. */
export function V10FormRail({ facets, filters }: { facets: CatalogueFacets; filters: CatalogueFilters }) {
  const params = filterParams(filters);
  const total = facets.formGroups.reduce((n, group) => n + group.count, 0);
  return (
    <aside className="svs-rail" aria-label={copy.filters.formsLabel}>
      <h3>{v3.categories}</h3>
      <div>
        <RailLink href={catalogueHref({ ...params, form: undefined })} label={v3.allForms} current={!filters.form} tone="all" count={total} />
        {facets.formGroups.map((group) => (
          <RailLink
            key={group.key}
            href={catalogueHref({ ...params, form: group.key })}
            label={group.name}
            current={filters.form === group.key}
            tone={group.key}
            icon={group.icon}
            count={group.count}
          />
        ))}
      </div>
    </aside>
  );
}

/** The search row: a plain GET form so the URL holds the filters. The sort and care-area selects join it by id. */
export function V10FilterForm({
  filters,
}: {
  filters: CatalogueFilters;
}) {
  const key = [filters.form, filters.area, filters.brand, filters.system, filters.pack, filters.sort, filters.q].join("|");
  return (
    <form key={key} id="products-filters" action="/products" method="get" role="search" aria-label={copy.filters.label} className="svs-filterform">
      {filters.brand && <input type="hidden" name="brand" value={filters.brand} />}
      {filters.system && <input type="hidden" name="system" value={filters.system} />}
      {filters.form && <input type="hidden" name="form" value={filters.form} />}
      {filters.pack && <input type="hidden" name="pack" value={filters.pack} />}
      <SubmitOnClear />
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
    </form>
  );
}

/** Sort, pack chips and the care-area row, as on Build Your Brand: they sit beside the rail. */
export function V10Toolbar({ facets, filters }: { facets: CatalogueFacets; filters: CatalogueFilters }) {
  const params = filterParams(filters);
  return (
    <>
      <div className="svs-strip" role="group" aria-label={copy.filters.label}>
        <label className="svs-sort">
          <span>{v3.sortLabel}</span>
          <AutoSubmitSelect form="products-filters" name="sort" aria-label={copy.filters.sort} defaultValue={filters.sort}>
            {catalogueSorts.map((s) => (
              <option key={s} value={s}>
                {copy.filters.sorts[s]}
              </option>
            ))}
          </AutoSubmitSelect>
        </label>
        <Link href={catalogueHref({ ...params, pack: undefined })} aria-current={!filters.pack ? "true" : undefined}>
          {v3.allPacks}
        </Link>
        {facets.packs.map((pack) => (
          <Link key={pack} href={catalogueHref({ ...params, pack })} aria-current={filters.pack === pack ? "true" : undefined}>
            {pack}
          </Link>
        ))}
      </div>
      {facets.careAreas.length > 0 && (
        <div className="co-topic">
          <label>
            {v3.topic}
            <AutoSubmitSelect key={filters.area ?? ""} form="products-filters" name="area" aria-label={copy.filters.area} defaultValue={filters.area ?? ""}>
              <option value="">{v3.allCareAreas}</option>
              {facets.careAreas.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.name}
                </option>
              ))}
            </AutoSubmitSelect>
          </label>
          <small>{v3.topicNote}</small>
        </div>
      )}
    </>
  );
}
