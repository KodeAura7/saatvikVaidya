import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { productHref } from "@/lib/catalogue";
import { formatPaise } from "@/lib/format";
import type { ProductCard as ProductCardData } from "@/server/catalogue/products";
import { QuickAdd } from "./quick-add";

const pill = (
  <>
    <path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z" />
    <path d="m8.3 8.3 7.4 7.4" />
  </>
);

/** One product in the v10 grid (`.svs-card`): photo, brand, name, pack, MRP, add. */
export function V10Card({ product }: { product: ProductCardData }) {
  const below = product.price.unitPaise < product.price.mrpPaise;
  const others = product.sizes.filter((size) => size.id !== product.id).map((size) => size.packSize);
  const pack = others.length ? copy.card.alsoIn(product.packSize, others) : product.packSize;
  const percentOff =
    below && !product.guest
      ? Math.round(((product.price.mrpPaise - product.price.unitPaise) / product.price.mrpPaise) * 100)
      : 0;
  const rateLabel = product.price.tier === "mrp" ? copy.card.ourPrice : copy.card.netRate;
  return (
    <li className="svs-card">
      <Link className="svs-cardlink" href={productHref(product.slug)}>
        <div className="svs-art svs-tone-tabs">
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async" alt={product.image.alt} src={product.image.src} />
          ) : (
            <>
              <span className="svs-glyph">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {pill}
                </svg>
              </span>
              <span className="svs-pending">{copy.v3.photoPending}</span>
            </>
          )}
        </div>
        <div className="svs-cardcopy">
          {product.brandName && <span className="svs-badge">{product.brandName}</span>}
          <h3>{product.name}</h3>
          <p>
            {[product.formName, pack].filter(Boolean).join(" · ")}
            {product.isSample && ` · ${copy.card.sample}`}
            {!product.inStock && ` · ${copy.card.outOfStock}`}
          </p>
          <div className="svs-cardprice">
            <small>{copy.card.mrp}</small>
            {below ? <s>{formatPaise(product.price.mrpPaise)}</s> : <strong>{formatPaise(product.price.unitPaise)}</strong>}
            {below && (
              <>
                <small>
                  {rateLabel}
                  {percentOff > 0 && (
                    <>
                      {" · "}
                      <span data-testid="percent-off">{copy.card.percentOff(percentOff)}</span>
                    </>
                  )}
                </small>
                <strong>{formatPaise(product.price.unitPaise)}</strong>
              </>
            )}
          </div>
        </div>
      </Link>
      <div className="svs-cardbuy">
        <QuickAdd productId={product.id} name={product.name} moq={product.moq} outOfStock={!product.inStock} />
      </div>
    </li>
  );
}

export function V10Grid({ products, label }: { products: ProductCardData[]; label: string }) {
  return (
    <ul className="svs-grid" aria-label={label}>
      {products.map((product) => (
        <V10Card key={product.slug} product={product} />
      ))}
    </ul>
  );
}
