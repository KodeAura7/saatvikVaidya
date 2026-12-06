import { GuestDiscountBanner } from "@/components/site/catalogue/guest-discount-banner";
import type { Metadata } from "next";
import Link from "next/link";
import { Lock, Search, SearchX } from "lucide-react";
import { CataloguePagination } from "@/components/site/catalogue/catalogue-pagination";
import { ProductGrid } from "@/components/site/catalogue/product-card";
import { SampleNote } from "@/components/site/catalogue/sample-note";
import { PageHero } from "@/components/site/page-hero";
import { ButtonArrow, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { catalogue as copy } from "@/content/catalogue";
import { catalogueHref } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import {
  catalogueFiltersSchema,
  listCatalogue,
  type CatalogueListing,
} from "@/server/catalogue/products";
import {
  CourseResults,
  EbookResults,
  InfluencerResults,
  SearchGroup,
  SearchTabs,
  ThreadResults,
  searchHref,
} from "@/components/site/search/search-results";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import {
  SEARCH_TAB_LIMIT,
  searchCourses,
  searchEbooks,
  searchInfluencers,
  searchThreads,
  searchTypeSchema,
  type CourseHit,
  type EbookHit,
  type InfluencerHit,
  type ThreadHit,
} from "@/server/search/search";
import { getSetting } from "@/server/content/settings";
import { getPricingViewer } from "@/server/pricing";

const text = copy.search;

export async function generateMetadata({
  searchParams,
}: PageProps<"/search">): Promise<Metadata> {
  const { q } = catalogueFiltersSchema.parse(await searchParams);
  return {
    title: q ? text.metaTitleFor(q) : text.metaTitle,
    robots: { index: false },
  };
}

/**
 * Site search with category tabs (All, Influencers, Products, Courses,
 * eBooks, Dr. Talk),
 * like a social app's search. The header's search field (and its phone icon)
 * land here; the page has its own field too, since phones have no header
 * field. Dr. Talk is searched only for signed-in members, as the feed is.
 */
export default async function SearchPage({
  searchParams,
}: PageProps<"/search">) {
  const raw = await searchParams;
  const parsed = catalogueFiltersSchema.parse(raw);
  const type = searchTypeSchema.parse(raw.type);
  // Products are searched across the whole catalogue: only the words and the page count.
  const filters = { ...parsed, form: undefined, area: undefined, brand: undefined, sort: "featured" as const };
  const q = filters.q;
  const [viewer, popular, discount, session] = await Promise.all([
    getPricingViewer(),
    getSetting("search.popular"),
    getSetting("pricing.discount"),
    getSession(),
  ]);
  const viewerId = session?.user.id ?? null;
  const all = type === "all";
  // "All" shows the first few of each kind; a tab shows its own list. The
  // other kinds are still counted for the tabs.
  const [listing, influencers, courses, ebooks, threads] = q
    ? await Promise.all([
        listCatalogue(
          all ? { ...filters, page: 1 } : filters,
          viewer,
          discount.percent,
        ),
        searchInfluencers(q, type === "influencers" ? SEARCH_TAB_LIMIT : all ? ALL_PREVIEW : 0),
        searchCourses(q, type === "courses" ? SEARCH_TAB_LIMIT : all ? ALL_PREVIEW : 0),
        searchEbooks(q, type === "ebooks" ? SEARCH_TAB_LIMIT : all ? ALL_PREVIEW : 0),
        searchThreads(viewerId, q, type === "threads" ? SEARCH_TAB_LIMIT : all ? ALL_PREVIEW : 0),
      ])
    : [null, null, null, null, null];

  return (
    <>
    {viewer.kind === "guest" && <GuestDiscountBanner next="/search" />}
    <PageHero eyebrow={text.eyebrow} title={text.title} description={text.description} />
    <div className="shell pt-7 pb-24 md:pt-13.5">
      <form
        role="search"
        action="/search"
        method="get"
        aria-label={text.label}
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2.25"
      >
        {type !== "all" && <input type="hidden" name="type" value={type} />}
        <div className="flex h-11 min-w-0 items-center gap-2 rounded-md border border-line bg-surface px-3 transition focus-within:border-brand focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
          <Search aria-hidden className="size-4.5 shrink-0 text-muted" />
          <label htmlFor="search-q" className="sr-only">
            {text.label}
          </label>
          <input
            id="search-q"
            type="search"
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder={text.placeholder}
            maxLength={100}
            autoComplete="off"
            enterKeyHint="search"
            className="h-full w-full min-w-0 bg-transparent text-small text-ink outline-none placeholder:text-muted"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-brand px-5 font-heading text-small font-extrabold text-white transition hover:bg-brand-dark"
        >
          <Search aria-hidden className="size-4 max-sm:hidden" />
          {text.submit}
        </button>
      </form>

      {!q && (
        <div className="mt-8">
          <p className="text-body text-muted">{text.prompt}</p>
          {popular.length > 0 && (
            <>
              <h2 className="mt-6 font-heading text-label text-brand-mid uppercase">
                {text.popular}
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {popular.map((term) => (
                  <li key={term}>
                    <Link
                      href={`/search?q=${encodeURIComponent(term)}`}
                      className="inline-flex min-h-10 items-center rounded-md border border-line bg-surface px-3.5 text-small font-bold text-ink transition hover:border-brand hover:text-brand"
                    >
                      {term}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Link href="/products" className={cn(buttonClasses({ variant: "secondary" }), "mt-8")}>
            {text.browseAll}
            <ButtonArrow />
          </Link>
        </div>
      )}

      {listing && influencers && courses && ebooks && threads && q && (
        <>
          <SearchTabs
            q={q}
            current={type}
            tabs={[
              { type: "all", count: null },
              { type: "influencers", count: influencers.total },
              { type: "products", count: listing.total },
              { type: "courses", count: courses.total },
              { type: "ebooks", count: ebooks.total },
              { type: "threads", count: viewerId ? threads.total : null },
            ]}
          />
          <div className="mt-6">
            {type === "all" && (
              <AllResults
                q={q}
                listing={listing}
                influencers={influencers}
                courses={courses}
                ebooks={ebooks}
                threads={threads}
                signedIn={viewerId !== null}
              />
            )}
            {type === "influencers" && (
              <TabResults
                q={q}
                type="influencers"
                total={influencers.total}
                shown={influencers.items.length}
                browse={{ href: "/doctor-talk", label: text.browseInfluencers }}
              >
                <InfluencerResults items={influencers.items} label={tabTitle("influencers", influencers.total, q)} />
              </TabResults>
            )}
            {type === "products" && <ProductResults q={q} listing={listing} />}
            {type === "courses" && (
              <TabResults
                q={q}
                type="courses"
                total={courses.total}
                shown={courses.items.length}
                browse={{ href: "/courses", label: text.browseCourses }}
              >
                <CourseResults items={courses.items} label={tabTitle("courses", courses.total, q)} />
              </TabResults>
            )}
            {type === "ebooks" && (
              <TabResults
                q={q}
                type="ebooks"
                total={ebooks.total}
                shown={ebooks.items.length}
                browse={{ href: "/ebooks", label: text.browseEbooks }}
              >
                <EbookResults items={ebooks.items} label={tabTitle("ebooks", ebooks.total, q)} />
              </TabResults>
            )}
            {type === "threads" &&
              (viewerId ? (
                <TabResults
                  q={q}
                  type="threads"
                  total={threads.total}
                  shown={threads.items.length}
                  browse={{ href: "/doctor-talk", label: text.browseThreads }}
                >
                  <ThreadResults items={threads.items} label={tabTitle("threads", threads.total, q)} />
                </TabResults>
              ) : (
                <EmptyState
                  icon={<Lock aria-hidden />}
                  title={text.threadsSignIn.title}
                  description={text.threadsSignIn.text}
                  action={
                    <Link href={signInPath(searchHref(q, "threads"))} className={buttonClasses({})}>
                      {text.threadsSignIn.action}
                    </Link>
                  }
                />
              ))}
          </div>
        </>
      )}
    </div>
    </>
  );
}

/** How many of each kind the "All" tab shows before "See all". */
const ALL_PREVIEW = 3;
const ALL_PRODUCTS = 4;

type Nouned = keyof typeof text.nouns;

const tabTitle = (type: Nouned, total: number, q: string) => {
  const [one, many] = text.nouns[type];
  return text.countFor(total, one, many, q);
};

const headingClasses =
  "font-heading text-[24px] leading-[1.1] font-extrabold tracking-[-0.035em] text-ink md:text-[28px]";

function NothingFound({ q }: { q: string }) {
  return (
    <EmptyState
      icon={<SearchX aria-hidden />}
      title={text.empty.title(q)}
      description={text.empty.line}
      action={
        <Link href="/products" className={buttonClasses({ variant: "secondary" })}>
          {text.browseAll}
        </Link>
      }
    />
  );
}

function AllResults({
  q,
  listing,
  influencers,
  courses,
  ebooks,
  threads,
  signedIn,
}: {
  q: string;
  listing: CatalogueListing;
  influencers: { total: number; items: InfluencerHit[] };
  courses: { total: number; items: CourseHit[] };
  ebooks: { total: number; items: EbookHit[] };
  threads: { total: number; items: ThreadHit[] };
  signedIn: boolean;
}) {
  const nothing =
    listing.total + influencers.total + courses.total + ebooks.total + threads.total === 0;
  if (nothing) {
    return (
      <section aria-labelledby="search-results">
        <h2 id="search-results" className="sr-only">{text.resultsTitle(q)}</h2>
        <NothingFound q={q} />
        {!signedIn && (
          <p className="mt-4 text-center text-small text-muted">
            <Link href={signInPath(searchHref(q, "threads"))} className="font-black text-brand underline-offset-4 hover:underline">
              {text.threadsSignIn.title}
            </Link>
          </p>
        )}
      </section>
    );
  }
  const products = listing.products.slice(0, ALL_PRODUCTS);
  return (
    <div>
      <h2 className="sr-only">{text.resultsTitle(q)}</h2>
      {influencers.items.length > 0 && (
        <SearchGroup id="search-influencers" title={text.tabs.influencers} href={searchHref(q, "influencers")}>
          <InfluencerResults items={influencers.items} label={tabTitle("influencers", influencers.total, q)} />
        </SearchGroup>
      )}
      {products.length > 0 && (
        <SearchGroup id="search-products" title={text.tabs.products} href={searchHref(q, "products")}>
          {products.some((product) => product.isSample) && (
            <SampleNote className="mb-4">{copy.sampleNote}</SampleNote>
          )}
          <ProductGrid products={products} label={copy.listing.resultsFor(listing.total, q)} />
        </SearchGroup>
      )}
      {courses.items.length > 0 && (
        <SearchGroup id="search-courses" title={text.tabs.courses} href={searchHref(q, "courses")}>
          <CourseResults items={courses.items} label={tabTitle("courses", courses.total, q)} />
        </SearchGroup>
      )}
      {ebooks.items.length > 0 && (
        <SearchGroup id="search-ebooks" title={text.tabs.ebooks} href={searchHref(q, "ebooks")}>
          <EbookResults items={ebooks.items} label={tabTitle("ebooks", ebooks.total, q)} />
        </SearchGroup>
      )}
      {threads.items.length > 0 && (
        <SearchGroup id="search-threads" title={text.tabs.threads} href={searchHref(q, "threads")}>
          <ThreadResults items={threads.items} label={tabTitle("threads", threads.total, q)} />
        </SearchGroup>
      )}
    </div>
  );
}

function ProductResults({ q, listing }: { q: string; listing: CatalogueListing }) {
  return (
    <section aria-labelledby="search-results">
      <div className="mb-5.5 flex flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
        <h2 id="search-results" className={headingClasses}>
          {copy.listing.resultsFor(listing.total, q)}
        </h2>
        {listing.total > 0 && (
          <Link
            href={catalogueHref({ q })}
            className="inline-flex min-h-11 items-center gap-2 text-small font-black text-brand underline-offset-4 hover:underline"
          >
            {text.refine}
            <ButtonArrow />
          </Link>
        )}
      </div>
      {listing.products.length > 0 ? (
        <>
          {listing.products.some((product) => product.isSample) && (
            <SampleNote className="mb-4">{copy.sampleNote}</SampleNote>
          )}
          <ProductGrid
            products={listing.products}
            label={copy.listing.resultsFor(listing.total, q)}
          />
          <CataloguePagination
            basePath="/search"
            params={{ q, type: "products" }}
            page={listing.page}
            pageCount={listing.pageCount}
          />
        </>
      ) : (
        <NothingFound q={q} />
      )}
    </section>
  );
}

function TabResults({
  q,
  type,
  total,
  shown,
  browse,
  children,
}: {
  q: string;
  type: Nouned;
  total: number;
  shown: number;
  browse: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby="search-results">
      <h2 id="search-results" className={cn(headingClasses, "mb-5.5")}>
        {tabTitle(type, total, q)}
      </h2>
      {total > 0 ? (
        <>
          {children}
          {total > shown && <p className="mt-4 text-small text-muted">{text.moreNote(shown)}</p>}
        </>
      ) : (
        <EmptyState
          icon={<SearchX aria-hidden />}
          title={text.emptyTab.title(text.nouns[type][1], q)}
          description={text.emptyTab.line}
          action={
            <Link href={browse.href} className={buttonClasses({ variant: "secondary" })}>
              {browse.label}
            </Link>
          }
        />
      )}
    </section>
  );
}
