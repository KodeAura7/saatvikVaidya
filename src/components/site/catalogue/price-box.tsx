import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { signInPath } from "@/lib/auth-routes";
import { formatPaise } from "@/lib/format";
import type { ProductPage } from "@/server/catalogue/products";

const text = copy.product;

/**
 * The viewer's price with tax and saving, a line about professional prices
 * for anyone not getting them, and bulk tiers for those who do.
 */
export function PriceBox({ product }: { product: ProductPage }) {
  const { price } = product;
  const hint = (() => {
    switch (product.viewer) {
      case "guest":
        return (
          <>
            {text.hint.guest}{" "}
            <Link
              href={signInPath(`/products/${product.slug}`)}
              
            >
              {text.hint.guestAction}
            </Link>
          </>
        );
      case "customer":
        return text.hint.customer;
      case "unverifiedProfessional":
        return (
          <>
            {text.hint.unverified}{" "}
            <Link
              href="/account"
              
            >
              {text.hint.unverifiedAction}
            </Link>
          </>
        );
      case "professional":
        return null;
    }
  })();

  if (product.comingSoon) {
    return (
      <section aria-label={text.price.label}>
        <div className="svs-baseprice">
          <span>{copy.v3.comingSoon}</span>
          <b style={{ fontSize: ".8em" }}>{copy.v3.priceTba}</b>
        </div>
      </section>
    );
  }

  const below = price.unitPaise < price.mrpPaise;
  return (
    <section aria-label={text.price.label}>
      <div className="svs-baseprice">
        <span>{below ? copy.card.yourPrice : copy.card.mrp}</span>
        <b>
          {formatPaise(price.unitPaise)}
          {below && (
            <>
              {" "}
              <s style={{ fontWeight: 500, fontSize: ".85em" }}>
                <span className="sr-only">{copy.card.mrp} </span>
                {formatPaise(price.mrpPaise)}
              </s>
              {product.viewer !== "guest" && (
                <span data-testid="percent-off" style={{ fontSize: ".8em", marginLeft: 6 }}>
                  {copy.card.percentOff(Math.round(((price.mrpPaise - price.unitPaise) / price.mrpPaise) * 100))}
                </span>
              )}
            </>
          )}
        </b>
      </div>
      <p className="svs-verifynote">{text.price.inclusive(product.gstRate)}</p>
      {price.savingPaise > 0 && <p className="svs-verifynote">{text.price.save(formatPaise(price.savingPaise))}</p>}
      {hint && <p className="svs-verifynote">{hint}</p>}

      {price.bulkTiers.length > 0 && (
        <div className="svs-slabs">
          <h2>{text.price.bulkTitle}</h2>
          <table>
            <caption className="sr-only">{text.price.bulkCaption}</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">{text.price.quantityColumn}</th>
                <th scope="col">{text.price.priceColumn}</th>
              </tr>
            </thead>
            <tbody>
              {price.bulkTiers.map((tier) => (
                <tr key={tier.minQuantity}>
                  <th scope="row">{text.price.bulkQuantity(tier.minQuantity)}</th>
                  <td>
                    <b>{formatPaise(tier.pricePaise)}</b> <small>{text.price.bulkPerUnit}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
