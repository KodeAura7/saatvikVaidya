import { LangToggle } from "@/components/site/lang-toggle";
import { GuestDiscountBanner } from "@/components/site/catalogue/guest-discount-banner";
import type { Metadata } from "next";
import Link from "next/link";
import { catalogueHref } from "@/lib/catalogue";
import { PackageSearch } from "lucide-react";
import {
  ActiveFilters,
  filterParams,
} from "@/components/site/catalogue/active-filters";
import { V10Grid } from "@/components/site/catalogue/v10-card";
import { V10BrandTabs, V10FilterForm, V10FormRail, V10Toolbar } from "@/components/site/catalogue/v10-filters";
import { SampleNote } from "@/components/site/catalogue/sample-note";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { catalogue as copy } from "@/content/catalogue";
import { cartCount } from "@/server/cart/cart";
import { currentCartOwner } from "@/server/cart/request";
import {
  catalogueFiltersSchema,
  listCatalogue,
} from "@/server/catalogue/products";
import { getSetting } from "@/server/content/settings";
import { getPricingViewer } from "@/server/pricing";

const text = copy.listing;
const v3 = copy.v3;

export const metadata: Metadata = {
  title: text.metaTitle,
  description: text.metaDescription,
};

export default async function ProductsPage({
  searchParams,
}: PageProps<"/products">) {
  const [params, viewer, discount, inCart] = await Promise.all([
    searchParams,
    getPricingViewer(),
    getSetting("pricing.discount"),
    currentCartOwner().then(cartCount),
  ]);
  const listing = await listCatalogue(catalogueFiltersSchema.parse(params), viewer, discount.percent, true);
  const { filters, facets, products, total } = listing;
  const resultsLabel = filters.q
    ? text.resultsFor(total, filters.q)
    : text.results(total);

  return (
    <>
      {viewer.kind === "guest" && <GuestDiscountBanner next="/products" />}
      <div className="svs svs-trade" lang="en">
        <div className="svs-wrap">
          <header className="svs-head">
            <svg className="svs-flower" viewBox="0 0 140 140" aria-hidden>
              <g fill="none" stroke="currentColor" strokeWidth="1.25">
                {Array.from({ length: 16 }, (_, n) => (
                  <path key={n} transform={`rotate(${n * 22.5} 70 70)`} d="M70 16Q86 36 70 54Q54 36 70 16ZM70 3Q81 20 78 30" />
                ))}
                <circle cx="70" cy="70" r="16" />
                <circle cx="70" cy="70" r="12" />
              </g>
            </svg>
            <div className="svs-intro">
              <span className="svs-kicker">
                <i />
                {v3.kicker}
              </span>
              <h1>{v3.title}</h1>
              <p>{v3.intro}</p>
            </div>
            <div className="svs-herotools">
              <LangToggle hero />
              <Link href="/cart" className="svs-btn svs-cart svs-hero-cart" aria-label={copy.listing.orderListLabel(inCart)}>
                {v3.cart} <span className="svs-num">{inCart}</span>
              </Link>
            </div>
          </header>

          <ol className="co-steps" aria-label={text.stepsLabel}>
            {text.steps.map((step, index) => (
              <li
                key={step.title}
                aria-current={index === 0 ? "step" : undefined}
                data-state={index === 0 ? "active" : "pending"}
              >
                <b>{String(index + 1).padStart(2, "0")}</b>
                <div>
                  <strong>{step.title}</strong>
                  <small>{step.detail}</small>
                </div>
              </li>
            ))}
          </ol>

          <V10BrandTabs facets={facets} filters={filters} />

          <section id="svs-catalogue" aria-labelledby="catalogue-results">
            <V10FilterForm filters={filters} />
            <div className="svs-workbench">
              <V10FormRail facets={facets} filters={filters} />
              <section className="svs-results" aria-label={text.sectionTitle}>
                <V10Toolbar facets={facets} filters={filters} />
                <div className="svs-resultbar">
                  <h3 role="status" aria-live="polite" aria-atomic>
                    {resultsLabel}
                  </h3>
                </div>
                <ActiveFilters filters={filters} facets={facets} />
                {products.length > 0 ? (
                  <>
                    {products.some((product) => product.isSample) && (
                      <SampleNote className="mb-4">{copy.sampleNote}</SampleNote>
                    )}
                    <V10Grid products={products} label={resultsLabel} />
                    {listing.page < listing.pageCount && (
                      <Link
                        href={catalogueHref({ ...filterParams(filters), page: String(listing.page + 1) })}
                        scroll={false}
                        className="svs-more"
                      >
                        {v3.showMore}
                      </Link>
                    )}
                  </>
                ) : (
                  <EmptyState
                    icon={<PackageSearch aria-hidden />}
                    title={text.empty.title}
                    description={text.empty.line}
                    action={
                      <Link href="/products" className={buttonClasses({ variant: "secondary" })}>
                        {text.empty.action}
                      </Link>
                    }
                  />
                )}
              </section>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
