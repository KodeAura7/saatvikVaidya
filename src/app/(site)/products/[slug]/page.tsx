import { GuestDiscountBanner } from "@/components/site/catalogue/guest-discount-banner";
import type { Metadata } from "next";
import { ShareButton } from "@/components/share-button";
import { share as shareCopy } from "@/content/share";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/site/catalogue/add-to-cart";
import { PriceBox } from "@/components/site/catalogue/price-box";
import { ProductGallery } from "@/components/site/catalogue/product-gallery";
import { SampleNote } from "@/components/site/catalogue/sample-note";
import { SizePicker } from "@/components/site/catalogue/size-picker";
import { catalogue as copy } from "@/content/catalogue";
import { notFoundScreen } from "@/content/errors";
import { catalogueHref, productHref } from "@/lib/catalogue";
import { readProductMeta, readProductPage } from "@/server/catalogue/products";
import { getSetting } from "@/server/content/settings";
import { getPricingViewer } from "@/server/pricing";

const text = copy.product;

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await readProductMeta((await params).slug);
  // Same title as the not-found screen it shows.
  if (!product) return { title: notFoundScreen.metaTitle };
  return { title: product.name, description: product.description.slice(0, 160) };
}

export default async function ProductPage({
  params,
}: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const [viewer, phone, discount] = await Promise.all([
    getPricingViewer(),
    getSetting("contact.phone"),
    getSetting("pricing.discount"),
  ]);
  const product = await readProductPage(slug, viewer, discount.percent);
  if (!product) notFound();

  const stock = (() => {
    switch (product.stock.kind) {
      case "in":
        return { label: text.stock.inStock, className: "bg-success-soft text-success" };
      case "low":
        return { label: text.stock.low(product.stock.left), className: "bg-orange-soft text-orange-ink" };
      case "out":
        return { label: text.stock.out, className: "bg-danger-soft text-danger" };
    }
  })();

  const longText = [
    product.description.trim() && {
      key: "description",
      title: text.sections.description,
      body: product.description,
    },
    product.ingredients && { key: "ingredients", title: text.sections.ingredients, body: product.ingredients },
    product.dosage && { key: "dosage", title: text.sections.dosage, body: product.dosage, note: text.dosageNote },
    ...product.sections.map((section) => ({
      key: `section-${section.id}`,
      title: section.label,
      body: section.body,
    })),
  ].filter(Boolean) as { key: string; title: string; body: string; note?: string }[];

  const details: [string, string][] = [
    ...(product.brand ? [[text.details.brand, product.brand.name] as [string, string]] : []),
    [text.details.form, product.form.name],
    ...(product.practiceAreas.length
      ? [[text.details.practiceAreas, product.practiceAreas.map((a) => a.name).join(", ")] as [string, string]]
      : []),
    [text.details.packSize, product.packSize],
    [text.details.gst, text.details.gstValue(product.gstRate)],
    [text.details.hsn, product.hsnCode],
    [text.details.moq, String(product.moq)],
  ];

  const mainImage = product.images[0] ?? null;
  return (
    <>
      {product.viewer === "guest" && <GuestDiscountBanner next={`/products/${product.slug}`} />}
      <div className="svs svs-trade" lang="en">
        <div className="svs-wrap">
          <div className="svs-subhead">
            <span className="svs-kicker">
              <i />
              {copy.v3.title}
            </span>
          </div>
          <Link href="/products" className="svs-btn svs-back">
            {text.backToProducts}
          </Link>

          <article className="svs-detail">
            <div className="svs-designview">
              <ProductGallery
                images={product.images}
                glyph={product.form.glyph}
                name={product.name}
                brandName={product.brand?.name ?? null}
              />
              {!mainImage && <span hidden />}
            </div>

            <div className="svs-detailcopy">
              {product.brand && (
                <Link href={catalogueHref({ brand: product.brand.key })} className="svs-badge">
                  {product.brand.name}
                </Link>
              )}
              <div className="svs-titlerow">
                <h1>{product.name}</h1>
                <ShareButton
                  path={`/products/${product.slug}`}
                  title={product.name}
                  text={shareCopy.productText(product.name)}
                  className="w-fit shrink-0"
                />
              </div>
              <p>
                <Link href={catalogueHref({ form: product.form.key })}>{product.form.name}</Link>
                {" · "}
                <span style={{ fontWeight: 700 }}>{product.comingSoon ? copy.v3.comingSoon : stock.label}</span>
                {product.isSample && ` · ${text.sampleBadge}`}
              </p>
              {product.sizes.length > 1 ? (
                <SizePicker sizes={product.sizes} currentId={product.id} hrefFor={productHref} />
              ) : (
                <div className="svs-field">
                  {text.packSize}
                  <strong>{product.packSize}</strong>
                </div>
              )}

              <PriceBox product={product} />

              {product.comingSoon ? (
                <p className="svs-note" style={{ fontWeight: 700 }}>
                  {copy.v3.comingSoonNote}
                </p>
              ) : (
                <AddToCart
                  productId={product.id}
                  name={product.name}
                  moq={Math.max(1, product.moq)}
                  left={product.stock.kind === "low" ? product.stock.left : null}
                  outOfStock={product.stock.kind === "out"}
                  phone={phone}
                  totalLine={{ unitPaise: product.price.unitPaise }}
                />
              )}

              {product.isSample && <SampleNote>{text.sampleNote}</SampleNote>}
              <p className="svs-note">{text.deliveryNote}</p>
            </div>
          </article>

          <div className="svs-detail svs-longtext">
            {longText.map((section) => (
              <section key={section.key}>
                <h2>{section.title}</h2>
                <p style={{ whiteSpace: "pre-line" }}>{section.body}</p>
                {section.note && <p className="svs-note">{section.note}</p>}
              </section>
            ))}
            <section>
              <h2>{text.sections.details}</h2>
              <dl className="svs-specs">
                {details.map(([term, value]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
