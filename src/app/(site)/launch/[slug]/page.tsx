import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { chooseBrandProductAction } from "@/app/(site)/launch/actions";
import { LaunchFrame } from "@/components/site/brand/launch-frame";
import { ScrollToDetail } from "@/components/site/brand/scroll-to-detail";
import { ProductCustomiser } from "@/components/site/brand/product-customiser";
import { SizePicker } from "@/components/site/catalogue/size-picker";
import { brand as copy } from "@/content/brand";
import { pickVariant } from "@/lib/brand-theme";
import { formatPaise } from "@/lib/format";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import { db } from "@/server/db";
import {
  brandVariantPhotos,
  findBrandProductBySlug,
} from "@/server/brand/drafts";

const text = copy.customise;
const catalogueText = copy.launch.v3.tile;
const count = (n: number) => new Intl.NumberFormat("en-IN").format(n);

export async function generateMetadata({ params }: PageProps<"/launch/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await findBrandProductBySlug(slug);
  return {
    title: product ? `${product.name} · ${copy.launch.metaTitle}` : copy.launch.metaTitle,
    robots: { index: false, follow: false },
  };
}

/**
 * A product's page in Build Your Brand ("View & customise", step 1): the
 * pack, its variant picker, facts and bulk prices. The
 * page is public, like the catalogue; "Continue — choose quantity" puts the
 * product in the signed-in buyer's Launch cart and opens step 2, and signed
 * out it asks to sign in first.
 */
export default async function LaunchProductPage({ params }: PageProps<"/launch/[slug]">) {
  const { slug } = await params;
  const product = await findBrandProductBySlug(slug);
  if (!product) notFound();
  const [session, photos] = await Promise.all([
    getSession(),
    brandVariantPhotos(product.id),
  ]);
  const inCart = session
    ? await db.brandCartItem.findUnique({
        where: { userId_productId: { userId: session.user.id, productId: product.id } },
        select: { labelTheme: true, quantity: true },
      })
    : null;
  const cartCount = session ? await db.brandCartItem.count({ where: { userId: session.user.id } }) : 0;
  const { terms } = product;
  const base = terms.unitPricePaise;
  const batches = [
    { minQty: terms.minQty, unitPricePaise: base },
    ...terms.tiers.map((tier) => ({ minQty: tier.minQty, unitPricePaise: tier.unitPricePaise })),
  ];
  return (
    <LaunchFrame step={1} cartCount={cartCount} compact>
      <ScrollToDetail />
      <Link href="/launch" className="svs-btn svs-back">
        {text.backToProducts}
      </Link>
      <ProductCustomiser
        productId={product.id}
        name={product.name}
        detail={`${product.formName} • ${product.packSize}`}
        variants={product.variants}
        initialTheme={pickVariant(inCart?.labelTheme, product.variants)?.key ?? ""}
        terms={terms}
        initialQuantity={inCart?.quantity ?? terms.minQty}
        photos={photos}
        image={product.image}
        glyph={product.glyph}
        action={session ? chooseBrandProductAction : null}
        signInHref={signInPath(`/launch/${product.slug}`)}
      >
        <span className="svs-badge">
          {product.medicineType === "PATENT"
            ? catalogueText.patent
            : catalogueText.classical(product.system === "UNANI" ? "Unani" : "Ayurveda")}
        </span>
        <h1 id="launch-step-title" tabIndex={-1}>
          {product.name}
        </h1>
        <p>{product.formName}</p>
        {product.sizes.length > 1 ? (
          <SizePicker
            sizes={product.sizes}
            currentId={product.id}
            hrefFor={(slug) => `/launch/${slug}`}
          />
        ) : (
          <div className="svs-field">
            {text.cataloguePack}
            <strong>{product.packSize}</strong>
          </div>
        )}
        <div className="svs-baseprice">
          <span>{text.baseRate}</span>
          <b>{formatPaise(base)}</b>
        </div>
        <fieldset className="svs-slabs">
          <legend>{text.batchTitle}</legend>
          <div>
            {batches.map((batch, index) => (
              <div key={batch.minQty} className="svs-slab" aria-current={index === 0 ? "true" : undefined}>
                <strong>{count(batch.minQty)}</strong>
                <small>
                  {index === 0
                    ? text.batchMin(batch.minQty)
                    : text.batchSave(Math.round((1 - batch.unitPricePaise / base) * 100))}
                </small>
              </div>
            ))}
          </div>
        </fieldset>
        {inCart && <p className="text-small text-muted">{text.inCart}</p>}
      </ProductCustomiser>
    </LaunchFrame>
  );
}
