import type { Metadata } from "next";
import Link from "next/link";
import { AutoSubmitSelect } from "@/components/site/auto-submit-select";
import { LineIcon } from "@/components/site/line-icon";
import { patientOrders as text } from "@/content/patient-orders";
import { catalogueFiltersSchema, listCatalogue } from "@/server/catalogue/products";
import { getSetting } from "@/server/content/settings";
import { getPricingViewer } from "@/server/pricing";

export const metadata: Metadata = {
  title: text.metaTitle,
  description: text.metaDescription,
};

export default async function PatientOrdersPage({ searchParams }: PageProps<"/patient-orders">) {
  const [params, viewer, discount] = await Promise.all([
    searchParams,
    getPricingViewer(),
    getSetting("pricing.discount"),
  ]);
  const { filters, facets, products, total, pageCount } = await listCatalogue(
    catalogueFiltersSchema.parse(params),
    viewer,
    discount.percent,
  );
  const c = text.catalogue;
  const query = {
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.brand ? { brand: filters.brand } : {}),
    ...(filters.area ? { area: filters.area } : {}),
  };
  return (
    <div className="ss-surface" lang="en">
      <div className="ss-wrap container">
        <header className="ss-head">
          <div className="ss-head-copy">
            <span className="ss-kicker">{text.kicker}</span>
            <h1>{text.title}</h1>
            <p>{text.intro}</p>
          </div>
          <div className="ss-head-right">
            <svg className="ss-botany" viewBox="0 0 300 184" aria-hidden="true">
              <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <circle cx="220" cy="114" r="76" />
                <circle cx="220" cy="114" r="85" />
                <circle cx="220" cy="114" r="94" />
                <path d="M30 170C60 110 110 70 190 40M70 150c-6-22 0-40 18-52M110 124c4-20 18-34 40-40M150 96c0-18 10-30 28-38" />
              </g>
            </svg>
            <span className="ss-head-icon">
              <LineIcon id="box" />
            </span>
          </div>
        </header>

        <div className="ss-tabs" role="group" aria-label={text.tabsLabel}>
          {text.tabs.map((tab, index) => (
            <button key={tab.key} type="button" className={index === 0 ? "ss-button selected" : "ss-button"} aria-pressed={index === 0}>
              <LineIcon id={tab.icon} />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="ss-context">
          <span className="ss-tag">
            <LineIcon id="leaf" />
            {text.tags[0]}
          </span>
          <span className="ss-sample">{text.tags[1]}</span>
        </div>

        <section className="ss-panel po-catalogue" aria-labelledby="po-title">
          <div className="ss-panel-title">
            <span className="ss-over">{c.over}</span>
            <h2 id="po-title">{c.title}</h2>
            <p>{c.body}</p>
          </div>
          <form className="po-tools" action="/patient-orders" method="get">
            <label className="ss-field po-field">
              <span>{c.search}</span>
              <input type="search" name="q" defaultValue={filters.q ?? ""} placeholder={c.searchPlaceholder} />
            </label>
            <label className="ss-field po-field">
              <span>{c.brand}</span>
              <AutoSubmitSelect name="brand" defaultValue={filters.brand ?? ""}>
                <option value="">{c.allBrands}</option>
                {facets.brands.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.name}
                  </option>
                ))}
              </AutoSubmitSelect>
            </label>
            <label className="ss-field po-field">
              <span>{c.area}</span>
              <AutoSubmitSelect name="area" defaultValue={filters.area ?? ""}>
                <option value="">{c.allAreas}</option>
                {facets.areas.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.name}
                  </option>
                ))}
              </AutoSubmitSelect>
            </label>
            <button type="button" className="ss-button primary">
              {c.edit(0)}
            </button>
          </form>
          <p className="po-tag-note">{c.tagNote}</p>
          <div className="po-matches">
            <div className="po-count">{c.matches(total)}</div>
          </div>
          {products.length === 0 ? (
            <p className="po-tag-note">{c.empty}</p>
          ) : (
            <div className="po-pack-grid">
              {products.map((p) => (
                <article key={p.id} className="po-pack">
                  <div className="po-thumb">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img loading="lazy" decoding="async" alt={p.image.alt} src={p.image.src} />
                    ) : (
                      <LineIcon id="pill" />
                    )}
                  </div>
                  <small>{p.brandName}</small>
                  <strong>{p.name}</strong>
                  <span>{p.packSize}</span>
                  <button type="button" className="ss-button">
                    {c.add}
                  </button>
                </article>
              ))}
            </div>
          )}
          {filters.page < pageCount && (
            <Link className="ss-button" href={{ pathname: "/patient-orders", query: { ...query, page: filters.page + 1 } }}>
              {c.more}
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}
