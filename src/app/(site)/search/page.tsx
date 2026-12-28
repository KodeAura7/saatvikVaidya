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
  BrandProductResults,
  CourseResults,
  EbookResults,
  LiveResults,
  PeopleResults,
  QuizResults,
  ResourceResults,
  SearchGroup,
  SearchTabs,
  ThreadResults,
  VideoResults,
  searchHref,
} from "@/components/site/search/search-results";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import {
  SEARCH_TAB_LIMIT,
  searchBuildYourBrand,
  searchCourses,
  searchEbooks,
  searchLive,
  searchPeople,
  searchQuizzes,
  searchResources,
  searchThreads,
  searchTypeSchema,
  searchVideos,
  type SearchFound,
  type SearchType,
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
 * Universal search with category tabs (All, Posts, Courses, Products, Videos,
 * Books, People), like a social app's search. The header's search field (and
 * its phone icon) land here; the page has its own field too, since phones have
 * no header field. Posts are searched only for signed-in members, as the feed
 * is. Every kind reads only what the viewer may see (see src/server/search).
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
  // "All" shows the first few of each kind; a tab shows its own lists. The
  // other kinds are still counted for the tabs.
  const takeFor = (own: SearchType) => (type === own ? SEARCH_TAB_LIMIT : all ? ALL_PREVIEW : 0);
  const results = q
    ? await Promise.all([
        listCatalogue(all ? { ...filters, page: 1 } : filters, viewer, discount.percent),
        searchBuildYourBrand(q, takeFor("products")),
        searchPeople(q, takeFor("people")),
        searchCourses(q, takeFor("courses")),
        searchLive(q, takeFor("courses")),
        searchQuizzes(q, takeFor("courses")),
        searchEbooks(q, takeFor("books")),
        searchResources(q, takeFor("books")),
        searchThreads(viewerId, q, takeFor("posts")),
        searchVideos(viewerId, q, takeFor("videos")),
      ])
    : null;
  const found = results && {
    listing: results[0],
    brand: results[1],
    people: results[2],
    courses: results[3],
    live: results[4],
    quizzes: results[5],
    ebooks: results[6],
    resources: results[7],
    threads: results[8],
    videos: results[9],
  };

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

      {found && q && (
        <>
          <SearchTabs
            q={q}
            current={type}
            tabs={[
              { type: "all", count: null },
              { type: "posts", count: viewerId ? found.threads.total : null },
              { type: "courses", count: found.courses.total + found.live.total + found.quizzes.total },
              { type: "products", count: found.listing.total + found.brand.total },
              { type: "videos", count: found.videos.total },
              { type: "books", count: found.ebooks.total + found.resources.total },
              { type: "people", count: found.people.total },
            ]}
          />
          <div className="mt-6">
            {type === "all" ? (
              <AllResults q={q} found={found} signedIn={viewerId !== null} />
            ) : type === "products" ? (
              <ProductResults q={q} listing={found.listing} brand={found.brand} />
            ) : type === "posts" && !viewerId ? (
              <EmptyState
                icon={<Lock aria-hidden />}
                title={text.postsSignIn.title}
                description={text.postsSignIn.text}
                action={
                  <Link href={signInPath(searchHref(q, "posts"))} className={buttonClasses({})}>
                    {text.postsSignIn.action}
                  </Link>
                }
              />
            ) : (
              <TabResults q={q} type={type} found={found} />
            )}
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

type Group = { tab: SearchType; id: string; title: string; total: number; shown: number; node: React.ReactNode };

/** The titled groups of results, in the order the All tab shows them (only those with something to show). */
function groupsOf(q: string, found: SearchFound): Group[] {
  const label = (key: keyof typeof text.sections) => text.sections[key];
  const list = (
    tab: SearchType,
    id: string,
    total: number,
    items: unknown[],
    node: React.ReactNode,
  ): Group[] =>
    items.length > 0 ? [{ tab, id, title: label(id as keyof typeof text.sections), total, shown: items.length, node }] : [];
  return [
    ...list("posts", "posts", found.threads.total, found.threads.items,
      <ThreadResults items={found.threads.items} label={tabTitle("posts", found.threads.total, q)} />),
    ...list("courses", "courses", found.courses.total, found.courses.items,
      <CourseResults items={found.courses.items} label={tabTitle("courses", found.courses.total, q)} />),
    ...list("courses", "live", found.live.total, found.live.items,
      <LiveResults items={found.live.items} label={label("live")} />),
    ...list("courses", "quizzes", found.quizzes.total, found.quizzes.items,
      <QuizResults items={found.quizzes.items} label={label("quizzes")} />),
    ...list("videos", "videos", found.videos.total, found.videos.items,
      <VideoResults items={found.videos.items} label={tabTitle("videos", found.videos.total, q)} />),
    ...list("books", "ebooks", found.ebooks.total, found.ebooks.items,
      <EbookResults items={found.ebooks.items} label={tabTitle("books", found.ebooks.total, q)} />),
    ...list("books", "resources", found.resources.total, found.resources.items,
      <ResourceResults items={found.resources.items} label={label("resources")} />),
    ...list("people", "people", found.people.total, found.people.items,
      <PeopleResults items={found.people.items} label={tabTitle("people", found.people.total, q)} />),
  ];
}

const productGroups = (q: string, found: SearchFound): React.ReactNode[] => [
  found.listing.products.length > 0 && (
    <SearchGroup key="top" id="search-top-brands" title={text.sections.topBrands} href={searchHref(q, "products")}>
      {found.listing.products.some((product) => product.isSample) && (
        <SampleNote className="mb-4">{copy.sampleNote}</SampleNote>
      )}
      <ProductGrid
        products={found.listing.products.slice(0, ALL_PRODUCTS)}
        label={copy.listing.resultsFor(found.listing.total, q)}
      />
    </SearchGroup>
  ),
  found.brand.items.length > 0 && (
    <SearchGroup key="byb" id="search-build-your-brand" title={text.sections.buildYourBrand} href={searchHref(q, "products")}>
      <BrandProductResults items={found.brand.items} label={text.sections.buildYourBrand} />
    </SearchGroup>
  ),
];

function AllResults({ q, found, signedIn }: { q: string; found: SearchFound; signedIn: boolean }) {
  const groups = groupsOf(q, found);
  const products = productGroups(q, found).filter(Boolean);
  if (groups.length === 0 && products.length === 0) {
    return (
      <section aria-labelledby="search-results">
        <h2 id="search-results" className="sr-only">{text.resultsTitle(q)}</h2>
        <NothingFound q={q} />
        {!signedIn && (
          <p className="mt-4 text-center text-small text-muted">
            <Link href={signInPath(searchHref(q, "posts"))} className="font-black text-brand underline-offset-4 hover:underline">
              {text.postsSignIn.title}
            </Link>
          </p>
        )}
      </section>
    );
  }
  const before = groups.filter((group) => group.tab === "posts" || group.tab === "courses");
  const after = groups.filter((group) => group.tab !== "posts" && group.tab !== "courses");
  const section = (group: Group) => (
    <SearchGroup key={group.id} id={`search-${group.id}`} title={group.title} href={searchHref(q, group.tab)}>
      {group.node}
    </SearchGroup>
  );
  return (
    <div>
      <h2 className="sr-only">{text.resultsTitle(q)}</h2>
      {before.map(section)}
      {products}
      {after.map(section)}
    </div>
  );
}

function ProductResults({ q, listing, brand }: { q: string; listing: CatalogueListing; brand: SearchFound["brand"] }) {
  const nothing = listing.total === 0 && brand.total === 0;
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
      {nothing && <NothingFound q={q} />}
      {listing.products.length > 0 && (
        <>
          {listing.products.some((product) => product.isSample) && (
            <SampleNote className="mb-4">{copy.sampleNote}</SampleNote>
          )}
          <ProductGrid products={listing.products} label={copy.listing.resultsFor(listing.total, q)} />
          <CataloguePagination
            basePath="/search"
            params={{ q, type: "products" }}
            page={listing.page}
            pageCount={listing.pageCount}
          />
        </>
      )}
      {brand.items.length > 0 && (
        <div className="mt-9">
          <h3 className="mb-4 font-heading text-[20px] leading-[1.15] font-extrabold tracking-[-0.03em] text-ink md:text-[22px]">
            {text.sections.buildYourBrand}
          </h3>
          <BrandProductResults items={brand.items} label={text.sections.buildYourBrand} />
        </div>
      )}
    </section>
  );
}

const browseFor: Record<Nouned, { href: string; label: string }> = {
  posts: { href: "/doctor-talk", label: text.browsePosts },
  courses: { href: "/courses", label: text.browseCourses },
  videos: { href: "/doctor-talk", label: text.browseVideos },
  books: { href: "/ebooks", label: text.browseBooks },
  people: { href: "/doctor-talk", label: text.browsePeople },
};

function TabResults({ q, type, found }: { q: string; type: SearchType; found: SearchFound }) {
  const noun = type as Nouned;
  const groups = groupsOf(q, found).filter((group) => group.tab === type);
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const shown = groups.reduce((sum, group) => sum + group.shown, 0);
  const browse = browseFor[noun];
  return (
    <section aria-labelledby="search-results">
      <h2 id="search-results" className={cn(headingClasses, "mb-5.5")}>
        {tabTitle(noun, total, q)}
      </h2>
      {total > 0 ? (
        <>
          {groups.map((group) => (
            <div key={group.id} className="mt-7 first:mt-0">
              {groups.length > 1 && (
                <h3 className="mb-3 font-heading text-[18px] leading-[1.15] font-extrabold text-ink">{group.title}</h3>
              )}
              {group.node}
            </div>
          ))}
          {total > shown && <p className="mt-4 text-small text-muted">{text.moreNote(shown)}</p>}
        </>
      ) : (
        <EmptyState
          icon={<SearchX aria-hidden />}
          title={text.emptyTab.title(text.nouns[noun][1], q)}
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
