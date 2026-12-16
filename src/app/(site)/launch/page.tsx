import { AutoSubmitSelect } from "@/components/site/auto-submit-select";
import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CreditCard,
  PackageSearch,
  Phone,
  ShoppingBag,
} from "lucide-react";
import {
  saveBrandAddressAction,
  placeBrandOrderAction,
} from "@/app/(site)/launch/actions";
import { ScrollToDetail } from "@/components/site/brand/scroll-to-detail";
import { BrandStep, LineMrpField } from "@/components/site/brand/brand-step";
import { LaunchFrame, StepHeading } from "@/components/site/brand/launch-frame";
import { LaunchCartLineControls } from "@/components/site/brand/launch-cart-line-controls";
import { LogoPreview } from "@/components/site/brand/logo-preview";
import { CoinsEarnNote } from "@/components/site/cart/coins-earn-note";
import { OrderSummary } from "@/components/site/cart/order-summary";
import { ProductVisual } from "@/components/site/catalogue/product-visual";
import { CheckoutForm } from "@/components/site/checkout/checkout-form";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { FormAlert } from "@/components/site/auth/form-alert";
import { ComingSoon, EmptyState } from "@/components/ui/empty-state";
import { brand as copy } from "@/content/brand";
import { catalogue as catalogueCopy } from "@/content/catalogue";
import { checkout as checkoutCopy } from "@/content/checkout";
import { checkoutOff as paused } from "@/content/maintenance";
import {
  brandSorts,
  launchHref,
  launchStepNumber,
  nextBrandTier,
} from "@/lib/brand";
import { variantName } from "@/lib/brand-theme";
import { cn } from "@/lib/cn";
import { formatDateTime, formatINR, formatPaise } from "@/lib/format";
import { brandCheckoutOffer } from "@/server/coins/ledger";
import { coins as coinsCopy } from "@/content/coins";
import { telHref } from "@/lib/phone";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import {
  brandCartTotals,
  furthestStep,
  readBrandCart,
  type BrandCartLine,
  type BrandCartView,
} from "@/server/brand/cart";
import {
  brandFiltersSchema,
  listBrandProducts,
  readDraft,
  type BrandDraftView,
  type BrandProduct,
} from "@/server/brand/drafts";
import {
  chosenProfile,
  listProfiles,
  type BrandProfileView,
} from "@/server/brand/profiles";
import { listAddresses } from "@/server/checkout/addresses";
import { getSetting } from "@/server/content/settings";
import { getPaymentProvider, paymentsAvailable } from "@/server/payments";

export const metadata: Metadata = {
  title: copy.launch.metaTitle,
  robots: { index: false, follow: false },
};

/**
 * Build Your Brand (P2.1, sign-in required): order products in your own
 * packaging in three steps. Step 1 picks products (each card opens its page
 * at /launch/[slug], where the label theme is chosen and the product goes
 * into the Launch cart), step 2 sets the quantities and the brand details
 * once for the whole order, step 3 is delivery and payment. The cart and the
 * brand are saved to the account. A step can only open once the steps
 * before it are done (step 2 always opens); anything else goes back to the
 * furthest step allowed.
 */
export default async function LaunchPage({
  searchParams,
}: PageProps<"/launch">) {
  const params = await searchParams;
  const requested = launchStepNumber(params.step);
  // Signed out: the product step is a public landing (the catalogue, the
  // live preview and a sign-in prompt). Every later step, and every server
  // action, still requires sign-in.
  const session = await getSession();
  if (!session) {
    if (requested > 1) redirect(signInPath(`/launch?step=${requested}`));
    return (
      <LaunchFrame step={1}>
        <ProductStep cart={null} params={params} />
      </LaunchFrame>
    );
  }
  const { user } = session;
  const [cart, draft, profiles] = await Promise.all([
    readBrandCart(user.id),
    readDraft(user.id),
    listProfiles(user.id),
  ]);
  const profile = chosenProfile(profiles, draft);
  const allowed = Math.max(2, furthestStep(cart, draft, profile));
  if (requested > allowed) redirect(`/launch?step=${allowed}`);
  const step = requested;

  return (
    <LaunchFrame step={step} cartCount={cart.lines.length} compact={step >= 2}>
        {step === 1 && <ProductStep cart={cart} params={params} />}
        {step === 2 && <BrandDetailsStep cart={cart} profile={profile} />}
        {step === 3 && draft && profile && (
          <ReviewStep
            cart={cart}
            draft={draft}
            profile={profile}
            userId={user.id}
          />
        )}
    </LaunchFrame>
  );
}

// ─── Step 1 ─────────────────────────────────────────────────────────────────

async function ProductStep({
  cart,
  params,
}: {
  /** Null when signed out: the catalogue shows, ordering asks to sign in. */
  cart: BrandCartView | null;
  params: Record<string, string | string[] | undefined>;
}) {
  const parsed = brandFiltersSchema.parse(params);
  // v10 opens on the Classical (Ayurvedic) family; Patent is the other tab.
  // A search with no family chosen looks across both.
  const type = parsed.type ?? (parsed.q ? undefined : "AYURVEDIC");
  const system = parsed.system ?? "AYURVEDA";
  const [listing] = await Promise.all([listBrandProducts({ ...parsed, type, system }, { cumulative: true })]);
  const { filters, products } = listing;
  const inCart = new Map((cart?.lines ?? []).map((line) => [line.productId, line.quantity]));
  const text = copy.product;
  const v3 = copy.launch.v3;
  const hrefFor = (next: Partial<Record<keyof typeof filters, string | number | undefined>>) =>
    launchHref({ ...filters, type, system, ...next, page: undefined });
  const resultsLabel = filters.q ? text.resultsFor(listing.total, filters.q) : text.results(listing.total);
  const key = [type, system, filters.pack, filters.form, filters.area, filters.sort, filters.q].join("|");
  const familyIcon = {
    AYURVEDIC: (
      <>
        <path d="M20 3C9 3 4 6 4 13a7 7 0 0 0 7 7c7 0 9-7 9-17Z" />
        <path d="m5 19 10-10" />
      </>
    ),
    PATENT: (
      <>
        <rect x="8" y="2" width="8" height="4" rx="1" />
        <path d="M9 6v3l-3 4v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6l-3-4V6" />
        <path d="M7 15h10" />
      </>
    ),
  } as const;

  if (listing.totalEligible === 0) {
    return (
      <>
        <ScrollToDetail selector="#launch-step-title" />
      <StepHeading title={text.title} line={text.line} />
        <EmptyState
          as="h3"
          icon={<PackageSearch aria-hidden />}
          title={text.none.title}
          description={text.none.line}
          className="mt-6 max-w-2xl"
        />
      </>
    );
  }

  return (
    <>
      <StepHeading title={text.title} line={text.line} hidden />
      {cart === null && (
        <p className="svs-verifynote">
          <Link href={signInPath("/launch")}>{copy.launch.guest.signIn}</Link> · {copy.launch.guest.line}
        </p>
      )}
      <section className="svs-picker">
        <nav className="svs-tablist" aria-label={v3.familyLabel}>
          {(["AYURVEDIC", "PATENT"] as const).map((item) => (
            <Link
              key={item}
              href={launchHref({ type: item })}
              aria-current={type === item ? "true" : undefined}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {familyIcon[item]}
              </svg>
              {v3.family[item]}
            </Link>
          ))}
        </nav>
        <div className="svs-systems">
          <span>{v3.systemLabel}</span>
          <nav className="svs-tablist" aria-label={v3.systemTabsLabel}>
            {(["AYURVEDA", "UNANI"] as const).map((item) => (
              <Link
                key={item}
                href={launchHref({ type: type ?? "AYURVEDIC", system: item })}
                aria-current={system === item ? "true" : undefined}
              >
                {v3.systems[item]}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section id="svs-catalogue" aria-labelledby="launch-results">
        <form key={key} action="/launch" method="get" role="search" aria-label={text.searchLabel} id="launch-filters" className="svs-filterform">
          {type && <input type="hidden" name="type" value={type} />}
          {system && <input type="hidden" name="system" value={system} />}
          {filters.pack && <input type="hidden" name="pack" value={filters.pack} />}
          {filters.form && <input type="hidden" name="form" value={filters.form} />}
          <div className="svs-directoryhead">
            <div>
              <small>{v3.browse}</small>
              <h2 id="launch-results">{v3.title(type ?? "AYURVEDIC", system)}</h2>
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
                aria-label={text.searchLabel}
                placeholder={v3.searchPlaceholder}
                defaultValue={filters.q ?? ""}
              />
            </label>
          </div>
        </form>

        <div className="svs-workbench">
          <aside className="svs-rail" aria-label={text.formsLabel}>
            <h3>{v3.categories}</h3>
            <div>
              <SideLink href={hrefFor({ form: undefined })} label={v3.all} current={!filters.form} tone="all" count={listing.forms.reduce((n, f) => n + f.count, 0)} />
              {listing.forms.map((option) => (
                <SideLink
                  key={option.key}
                  href={hrefFor({ form: option.key })}
                  label={option.name}
                  current={filters.form === option.key}
                  tone={option.key}
                  count={option.count}
                />
              ))}
            </div>
          </aside>

          <section className="svs-results" aria-label={copy.launch.catalogueTitle}>
          <div className="svs-strip" role="group" aria-label={text.filters.label}>
            <label className="svs-sort">
              <span>{v3.sortLabel}</span>
              <AutoSubmitSelect form="launch-filters" name="sort" aria-label={text.filters.sort} defaultValue={filters.sort}>
                {brandSorts.map((sort) => (
                  <option key={sort} value={sort}>
                    {text.filters.sorts[sort]}
                  </option>
                ))}
              </AutoSubmitSelect>
            </label>
            <Link href={hrefFor({ pack: undefined })} aria-current={!filters.pack ? "true" : undefined}>
              {v3.allPacks}
            </Link>
            {listing.packs.map((pack) => (
              <Link key={pack} href={hrefFor({ pack })} aria-current={filters.pack === pack ? "true" : undefined}>
                {pack}
              </Link>
            ))}
          </div>
          {listing.areas.length > 0 && (
            <div className="co-topic">
              <label>
                {v3.topic}
                <AutoSubmitSelect form="launch-filters" name="area" aria-label={text.filters.area} defaultValue={filters.area ?? ""}>
                  <option value="">{v3.allCareAreas}</option>
                  {listing.areas.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.name}
                    </option>
                  ))}
                </AutoSubmitSelect>
              </label>
              <small>{v3.topicNote}</small>
            </div>
          )}
            <div className="svs-resultbar">
              <h3 role="status" aria-live="polite" aria-atomic>
                {resultsLabel}
              </h3>
            </div>
            {products.length === 0 ? (
              <EmptyState
                as="h3"
                icon={<PackageSearch aria-hidden />}
                title={text.empty}
                action={
                  <Link href={launchHref({})} className={buttonClasses({ variant: "secondary" })}>
                    {text.clearAll}
                  </Link>
                }
              />
            ) : (
              <>
                <ul aria-label={text.listLabel} className="svs-grid">
                  {products.map((product) => (
                    <ProductChoice
                      key={product.id}
                      product={product}
                      // Any size of the product in the cart marks the card.
                      inCart={
                        [product.id, ...product.sizes.map((size) => size.id)]
                          .map((id) => inCart.get(id))
                          .find((quantity) => quantity !== undefined) ?? null
                      }
                    />
                  ))}
                </ul>
                {listing.page < listing.pageCount && (
                  <Link
                    href={launchHref({
                      ...filters,
                      type,
                      system,
                      sort: filters.sort === "featured" ? undefined : filters.sort,
                      minPrice: filters.minPrice?.toString(),
                      maxPrice: filters.maxPrice?.toString(),
                      page: listing.page + 1,
                    })}
                    scroll={false}
                    className="svs-more"
                  >
                    {v3.showMore}
                  </Link>
                )}
              </>
            )}
          </section>
        </div>
      </section>
    </>
  );
}

/** One category in the form rail (`.svs-railbtn`): a link that sets the form filter. */
const formMarks: Record<string, ReactNode> = {
  liquids: (
    <>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M9 6v3l-3 4v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6l-3-4V6" />
      <path d="M7 15h10" />
    </>
  ),
  powder: (
    <>
      <path d="M3 13h18c-.7 4.7-3.5 7-9 7s-8.3-2.3-9-7Z" />
      <path d="m5 13 5-6 3 3 2-2 4 5" />
    </>
  ),
  oil: (
    <>
      <path d="M12 2S5.5 10 5.5 15a6.5 6.5 0 1 0 13 0C18.5 10 12 2 12 2Z" />
      <path d="M9 15c0 2 1 3 3 3" />
    </>
  ),
  paste: (
    <>
      <rect x="5" y="6" width="14" height="4" rx="1.5" />
      <rect x="6" y="10" width="12" height="11" rx="2" />
      <path d="M9 15h6" />
    </>
  ),
  care: (
    <>
      <rect x="7" y="8" width="10" height="13" rx="2" />
      <path d="M10 8V5h4v3m-2-3V3h6" />
      <path d="M10 14h4" />
    </>
  ),
  other: (
    <>
      <path d="m3 8 9-5 9 5v9l-9 5-9-5Z" />
      <path d="m3 8 9 5 9-5m-9 5v9" />
    </>
  ),
  sets: (
    <>
      <rect x="3" y="5" width="12" height="14" rx="2" />
      <path d="M15 9h5l1 2v8h-6M6 9h6m-6 3h4" />
    </>
  ),
  tea: (
    <>
      <path d="M3 9h15v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Z" />
      <path d="M18 10h1a3 3 0 0 1 0 6h-2M7 6c2-2 0-2 2-4m3 4c2-2 0-2 2-4" />
    </>
  ),
};

function SideLink({ href, label, current, tone, count }: { href: string; label: string; current: boolean; tone: string; count?: number }) {
  return (
    <Link href={href} className="svs-railbtn sv-side-item" aria-current={current ? "true" : undefined}>
      <span className="sv-side-icon" data-side-tone={tone} aria-hidden>
        <svg className="ac-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {tone === "all" ? (
            <>
              <rect x="3" y="3" width="7" height="7" rx="1.8" />
              <rect x="14" y="3" width="7" height="7" rx="1.8" />
              <rect x="3" y="14" width="7" height="7" rx="1.8" />
              <rect x="14" y="14" width="7" height="7" rx="1.8" />
            </>
          ) : tone in formMarks ? (
            formMarks[tone]
          ) : (
            <>
              <path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z" />
              <path d="m8.3 8.3 7.4 7.4" />
            </>
          )}
        </svg>
      </span>
      <span className="sv-side-label">{label}</span>
      {count !== undefined && <small className="sv-side-count">{count}</small>}
    </Link>
  );
}

/**
 * One product in the brand catalogue, as the v2 catalogue card: a coloured
 * pack header with "Your brand", the name and pack size, then the branded
 * price, minimum order, step and best bulk price, and "View & customise"
 * (the product's page, where the label theme is chosen).
 */
function ProductChoice({
  product,
  inCart,
}: {
  product: BrandProduct;
  inCart: number | null;
}) {
  const Tag = "li";
  const text = copy.product;
  const { terms } = product;
  const tile = copy.launch.v3.tile;
  const v3 = copy.launch.v3;
  const chosen = inCart !== null;
  // Fewer can be made than the minimum order: nothing can be ordered yet.
  const soldOut = product.makeable !== null && product.makeable < terms.minQty;
  return (
    // The whole card opens the product: "View & customise" is stretched over
    // it (one link for keyboards and screen readers). Sold-out cards have no link.
    <Tag className={cn("svs-card", chosen && "svs-card-chosen")} style={{ position: "relative" }}>
      <div className="svs-art svs-tone-tabs">
        {product.image ? (
          <ProductVisual image={product.image} glyph={product.glyph} />
        ) : (
          <>
            <span className="svs-glyph" aria-hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z" />
                <path d="m8.3 8.3 7.4 7.4" />
              </svg>
            </span>
            <span className="svs-pending">{catalogueCopy.v3.photoPending}</span>
          </>
        )}
        <span className="svs-rep">{chosen ? text.inCart : tile.designPreview}</span>
      </div>
      <div className="svs-cardcopy">
        <span className="svs-badge">
          {product.medicineType === "PATENT"
            ? tile.patent
            : tile.classical(v3.systems[product.system === "UNANI" ? "UNANI" : "AYURVEDA"])}
        </span>
        <h3>{product.name}</h3>
        <p>{product.sizes.length > 1 ? tile.packSizes(product.sizes.length) : product.packSize}</p>
        <div className="svs-cardprice">
          <small>{product.sizes.length > 1 ? tile.netRateFor(product.packSize) : tile.netRate}</small>
          <strong>{formatPaise(terms.unitPricePaise)}</strong>
        </div>
      </div>
      {soldOut && inCart === null ? (
        <span className="svs-cardaction">{text.outOfStockLine}</span>
      ) : (
        <Link
          href={`/launch/${product.slug}`}
          aria-label={copy.customise.viewLabel(product.name)}
          className="svs-cardaction after:absolute after:inset-0 after:content-['']"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2" />
          </svg>
          {tile.select}
        </Link>
      )}
    </Tag>
  );
}

// ─── Step 2 ─────────────────────────────────────────────────────────────────

/**
 * Quantity and brand details on one screen: the cart lines with their
 * quantity controls, the brand details form (a client component with the live
 * label preview) and the total. An empty cart shows the way back to step 1.
 */
async function BrandDetailsStep({
  cart,
  profile,
}: {
  cart: BrandCartView;
  profile: BrandProfileView | null;
}) {
  const text = copy.cart;
  if (cart.lines.length === 0) {
    return (
      <>
        <StepHeading title={text.title} line={text.line} />
        <EmptyState
          as="h3"
          icon={<ShoppingBag aria-hidden />}
          title={text.empty.title}
          description={text.empty.line}
          className="mt-6 max-w-2xl"
          action={
            <Link href="/launch" className={buttonClasses()}>
              {text.empty.browse}
            </Link>
          }
        />
      </>
    );
  }
  const [shipping, coinRules] = await Promise.all([getSetting("checkout.shipping"), getSetting("coins.rules")]);
  const totals = brandCartTotals(cart, shipping);
  const logo = profileLogoProps(profile);
  const firstProduct = cart.lines.find((line) => line.product)?.product ?? null;
  const lines = cart.lines.flatMap((line) =>
    line.product
      ? [
          {
            productId: line.productId,
            name: line.name,
            unitPricePaise: line.product.terms.unitPricePaise,
            maxMrpPaise: line.product.terms.maxMrpPaise,
            mrp: line.packMrpPaise ? Math.round(line.packMrpPaise / 100) : null,
          },
        ]
      : [],
  );
  return (
    <>
      <StepHeading title={copy.brandStep.quantityTitle} line={copy.brandStep.quantityLine} hidden />
      <BrandStep
        lines={lines}
        ready={cart.ready}
        profile={
          profile
            ? {
                brandName: profile.brandName,
                marketedByName: profile.marketedByName ?? "",
                marketedByAddress: profile.marketedByAddress ?? "",
                marketedByPin: profile.marketedByPin ?? "",
                contactPhone: profile.contactPhone ?? "",
                contactEmail: profile.contactEmail ?? "",
                logo: logo ? { src: logo.src, contentType: logo.contentType } : null,
              }
            : null
        }
        preview={firstProduct ? { name: firstProduct.name, packSize: firstProduct.packSize } : null}
        quantity={
          <section
            aria-labelledby="launch-quantity-title"
            className="rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 id="launch-quantity-title" className="text-h3 text-ink">
                  {copy.brandStep.quantityTitle}
                </h3>
                <p className="mt-1.5 text-small text-muted">{copy.brandStep.quantityLine}</p>
              </div>
              <Link
                href="/launch"
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                {text.addMore}
              </Link>
            </div>
            <ul aria-label={text.listLabel} className="mt-4 flex flex-col gap-4">
              {cart.lines.map((line) => (
                <CartLine key={line.productId} line={line} />
              ))}
            </ul>
            {cart.overLimit && (
              <div className="mt-4">
                <FormAlert>{text.overLimit}</FormAlert>
              </div>
            )}
          </section>
        }
        summary={
          <OrderSummary
            title={text.summaryTitle}
            totals={totals}
            coinsNote={<CoinsEarnNote rules={coinRules} orderPaise={totals.subtotalPaise} />}
          >
            <p className="text-small text-muted">{copy.brandStep.summaryNote}</p>
          </OrderSummary>
        }
      />
    </>
  );
}

/** One Launch cart line: price at this quantity, bulk tiers, quantity, line total. */
function CartLine({ line }: { line: BrandCartLine }) {
  const text = copy.cart;
  const product = line.product;
  const terms = product?.terms ?? null;
  const unit = terms?.unitLabel ?? "";
  const ruleId = `launch-rule-${line.productId}`;
  const next = terms && line.valid ? nextBrandTier(terms, line.quantity) : null;
  const bulk = terms !== null && line.unitPricePaise < terms.unitPricePaise;
  return (
    <li className="flex gap-3 rounded-xl border border-line bg-surface p-4 shadow-card sm:gap-4 sm:p-5">
      <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-line bg-surface-alt sm:size-20">
        <ProductVisual
          image={product?.image ?? null}
          glyph={product?.glyph ?? null}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold break-words text-ink">
              {line.name}
            </h3>
            {product && (
              <p className="text-small text-muted">
                {product.formName} · {product.packSize}
              </p>
            )}
          </div>
          {product && (
            <p className="text-right">
              <span className="block text-small text-muted">
                {text.lineTotal}
              </span>
              <span className="text-base font-extrabold text-ink">
                {formatPaise(line.lineTotalPaise)}
              </span>
            </p>
          )}
        </div>

        {!product || !terms ? (
          <FormAlert>{text.unavailable}</FormAlert>
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
              <span className="font-bold">
                {text.each(formatPaise(line.unitPricePaise))}
              </span>
              {bulk && <Badge variant="brand">{text.bulkApplied}</Badge>}
              <span id={ruleId} className="text-small text-muted">
                {text.steps(terms.minQty, unit)}
              </span>
            </p>
            {terms.tiers.length > 0 && (
              <ul
                aria-label={text.tiersLabel(line.name)}
                className="flex flex-wrap gap-1.5"
              >
                {[
                  {
                    minQty: terms.minQty,
                    unitPricePaise: terms.unitPricePaise,
                  },
                  ...terms.tiers,
                ].map((tier) => {
                  const current = tier.unitPricePaise === line.unitPricePaise;
                  return (
                    <li
                      key={tier.minQty}
                      className={cn(
                        "rounded-sm border px-2 py-1 text-small",
                        current
                          ? "border-brand bg-brand-soft font-bold text-brand"
                          : "border-line text-muted",
                      )}
                    >
                      {text.tier(
                        tier.minQty,
                        unit,
                        formatPaise(tier.unitPricePaise),
                      )}
                      {current && (
                        <span className="sr-only"> ({text.currentTier})</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {next && (
              <p className="text-small font-medium text-ink">
                {text.nextTier(
                  next.unitsMore,
                  unit,
                  formatPaise(next.tier.unitPricePaise),
                )}
              </p>
            )}
            {line.overStock && product.makeable !== null ? (
              <FormAlert>{text.overStock(product.makeable, unit)}</FormAlert>
            ) : (
              !line.valid && <FormAlert>{text.invalid(terms.minQty)}</FormAlert>
            )}
          </>
        )}
        <LaunchCartLineControls
          productId={line.productId}
          name={line.name}
          quantity={line.quantity}
          terms={terms}
          unitLabel={unit}
          removeOnly={!product}
          describedBy={product ? ruleId : undefined}
        />
        {product && <LineMrpField productId={line.productId} />}
      </div>
    </li>
  );
}

// ─── Brand logo ─────────────────────────────────────────────────────────────

function profileLogoProps(profile: BrandProfileView | null) {
  if (!profile?.logo) return null;
  return {
    // The time busts the browser's copy after a replacement.
    src: `/api/launch/logo?profile=${profile.id}&v=${profile.updatedAt.getTime()}`,
    ...profile.logo,
  };
}

// ─── Step 3 ─────────────────────────────────────────────────────────────────

function ReviewCard({
  title,
  editStep,
  children,
}: {
  title: string;
  editStep: number;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="rounded-xl border border-line bg-surface p-5 shadow-card"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-extrabold text-ink">{title}</h3>
        <Link
          href={editStep > 1 ? `/launch?step=${editStep}` : "/launch"}
          aria-label={copy.launch.editLabel(title)}
          className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline"
        >
          {copy.launch.edit}
        </Link>
      </div>
      <div className="mt-2 text-sm text-ink">{children}</div>
    </section>
  );
}

async function ReviewStep({
  cart,
  draft,
  profile,
  userId,
}: {
  cart: BrandCartView;
  draft: BrandDraftView;
  profile: BrandProfileView;
  userId: string;
}) {
  const [shipping, addresses, phone, checkoutSwitch, coinRules] =
    await Promise.all([
      getSetting("checkout.shipping"),
      listAddresses(userId),
      getSetting("contact.phone"),
      getSetting("checkout.enabled"),
      getSetting("coins.rules"),
    ]);
  const totals = brandCartTotals(cart, shipping);
  // What the buyer's coins could take off this order (only from the
  // smallest order that earns coins). The server works it out again.
  const offer = coinRules.enabled
    ? await brandCheckoutOffer(userId, totals.subtotalPaise, coinRules)
    : null;
  const coinOffer =
    offer && offer.balance > 0
      ? {
          balance: offer.balance,
          coins: offer.coins,
          discountPaise: offer.discountPaise,
          blockedUntil: offer.blockedUntil ? formatDateTime(offer.blockedUntil) : null,
          note: offer.belowMinimum
            ? coinsCopy.checkout.brandMinimum(offer.balance, formatINR(coinRules.minOrderRupees))
            : null,
          totals: brandCartTotals(cart, shipping, offer.discountPaise),
        }
      : null;
  const text = copy.review;
  const logo = profileLogoProps(profile);
  const details: [string, string | null][] = [
    [copy.detail.brandName, profile.brandName],
    [copy.detail.tagline, profile.tagline],
    [
      copy.detail.marketedBy,
      [profile.marketedByName, profile.marketedByAddress, profile.marketedByPin]
        .filter(Boolean)
        .join(", ") || null,
    ],
    [copy.detail.contactPhone, profile.contactPhone],
    [copy.detail.contactEmail, profile.contactEmail],
    [copy.detail.licenceNumbers, profile.licenceNumbers],
    [copy.detail.notes, draft.notes],
  ];
  const lines = cart.lines.flatMap((line) =>
    line.product ? [{ ...line, product: line.product }] : [],
  );

  return (
    <>
      <StepHeading title={text.title} line={text.line} />
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <ReviewCard title={text.products} editStep={2}>
          <ul className="flex flex-col divide-y divide-line">
            {lines.map((line) => (
              <li
                key={line.productId}
                className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0"
              >
                <span className="min-w-0">
                  <span className="block font-bold break-words">
                    {line.name}
                  </span>
                  <span className="text-muted">
                    {text.itemDetail(
                      line.quantity,
                      line.product.terms.unitLabel,
                      formatPaise(line.unitPricePaise),
                    )}
                  </span>
                  {line.packMrpPaise !== null && (
                    <span className="block text-small text-muted">
                      {text.themeMrp(
                        variantName(
                          line.theme,
                          line.product?.variants,
                          copy.customise.themes,
                        ),
                        formatPaise(line.packMrpPaise),
                      )}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-bold">
                  {formatPaise(line.lineTotalPaise)}
                </span>
              </li>
            ))}
          </ul>
        </ReviewCard>
        <ReviewCard title={text.packaging} editStep={2}>
          <div className="flex flex-col gap-3">
            {logo ? (
              <LogoPreview
                {...logo}
                alt={copy.packaging.logo.previewAlt(profile.brandName)}
              />
            ) : (
              <p className="text-muted">{text.noLogo}</p>
            )}
            <dl className="flex flex-col gap-1.5">
              {details.map(([label, value]) =>
                value ? (
                  <div key={label} className="min-w-0">
                    <dt className="text-small font-bold text-muted">{label}</dt>
                    <dd className="break-words whitespace-pre-line">{value}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </div>
        </ReviewCard>
        {/* "Label for each product" review is switched off for now.
        <ReviewCard title={copy.labels.review.title} editStep={3}>
          <ul className="flex flex-col divide-y divide-line">
            {labelLines.map((line) => {
              const edited = specFields(line.spec).filter(
                (field) => line.overrides[field] !== undefined,
              );
              return (
                <li key={line.productId} className="py-2 first:pt-0 last:pb-0">
                  <details>
                    <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="min-w-0 flex-1 font-bold break-words">
                        {line.name}
                      </span>
                      {edited.length > 0 && (
                        <Badge variant="gold">
                          {copy.labels.review.edited}
                        </Badge>
                      )}
                    </summary>
                    <dl className="mt-2 flex flex-col gap-1.5">
                      {specFields(line.spec).map((field) =>
                        line.values[field] ? (
                          <div key={field} className="min-w-0">
                            <dt className="text-small font-bold text-muted">
                              {copy.labels.fields[field]}
                            </dt>
                            <dd className="break-words whitespace-pre-line">
                              {line.values[field]}
                            </dd>
                          </div>
                        ) : null,
                      )}
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
        </ReviewCard>
        */}
      </div>

      {!checkoutSwitch.enabled ? (
        <EmptyState
          as="h3"
          icon={<CreditCard aria-hidden />}
          title={paused.title}
          description={paused.body}
          className="mt-8 max-w-2xl"
        />
      ) : (
        <CheckoutForm
          addresses={addresses}
          checkoutKey={randomUUID()}
          totals={totals}
          coinOffer={coinOffer}
          earnRules={coinRules}
          items={lines.map((line) => ({
            key: line.productId,
            name: line.name,
            detail: text.itemDetail(
              line.quantity,
              line.product.terms.unitLabel,
              formatPaise(line.unitPricePaise),
            ),
            totalPaise: line.lineTotalPaise,
          }))}
          confirmLabel={text.confirm}
          placeAction={placeBrandOrderAction}
          saveAddress={saveBrandAddressAction}
          placeLabel={getPaymentProvider().name !== "test" ? checkoutCopy.place.manualButton : text.place}
          placeNote={getPaymentProvider().name === "request" ? checkoutCopy.place.requestNote : getPaymentProvider().name === "manual" ? checkoutCopy.place.manualNote : text.note}
          paymentsOff={
            paymentsAvailable() ? null : (
              <ComingSoon
                icon={<CreditCard aria-hidden />}
                title={checkoutCopy.paymentsOff.title}
                description={checkoutCopy.paymentsOff.line(phone)}
                as="h3"
                className="px-4 py-6"
                action={
                  <a
                    href={telHref(phone)}
                    className={buttonClasses({ variant: "secondary" })}
                  >
                    <Phone aria-hidden className="size-4" />
                    {phone}
                  </a>
                }
              />
            )
          }
        />
      )}
    </>
  );
}
