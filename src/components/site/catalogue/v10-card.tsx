import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { productHref } from "@/lib/catalogue";
import { formatPaise } from "@/lib/format";
import type { ProductCard as ProductCardData } from "@/server/catalogue/products";

const pill = (
  <>
    <path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z" />
    <path d="m8.3 8.3 7.4 7.4" />
  </>
);

/**
 * One product in the v10 grid (`.svs-card`): photo, brand, name, pack, MRP and
 * "Select pack" (the product page, where the pack and quantity are chosen).
 */
export function V10Card({ product }: { product: ProductCardData }) {
  const packs = product.sizes.length;
  const { mrpPaise, unitPaise } = product.price;
  // Signed-out visitors only ever see the MRP.
  const percentOff = mrpPaise > 0 ? Math.round(((mrpPaise - unitPaise) / mrpPaise) * 100) : 0;
  const showOff = !product.guest && unitPaise < mrpPaise && percentOff > 0;
  return (
    <li className="svs-card" style={{ position: "relative" }}>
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
        <p>{packs > 1 ? copy.v3.packSizes(packs) : product.packSize}</p>
        <div className="svs-cardprice">
          {product.comingSoon ? (
            <>
              <small>{copy.v3.comingSoon}</small>
              <strong style={{ fontSize: ".85em" }}>{copy.v3.priceTba}</strong>
            </>
          ) : (
            <>
              <small>{packs > 1 ? copy.v3.mrpFor(product.packSize) : copy.card.mrp}</small>
              {showOff ? (
                <>
                  <strong>
                    {formatPaise(product.price.unitPaise)}{" "}
                    <s style={{ fontSize: ".75em", fontWeight: 500, opacity: 0.7 }}>
                      {formatPaise(product.price.mrpPaise)}
                    </s>
                  </strong>
                  <small data-testid="percent-off" style={{ color: "var(--color-success)", fontWeight: 700 }}>
                    {copy.card.percentOff(percentOff)}
                  </small>
                </>
              ) : (
                <strong>{formatPaise(product.price.mrpPaise)}</strong>
              )}
            </>
          )}
        </div>
      </div>
      <Link
        href={productHref(product.slug)}
        aria-label={copy.v3.selectLabel(product.name)}
        className="svs-cardaction after:absolute after:inset-0 after:content-['']"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
        {copy.v3.select}
      </Link>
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
