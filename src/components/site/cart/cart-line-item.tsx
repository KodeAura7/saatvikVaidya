import Link from "next/link";
import { ProductVisual } from "@/components/site/catalogue/product-visual";
import { cart as copy } from "@/content/cart";
import { catalogue } from "@/content/catalogue";
import { formatPaise } from "@/lib/format";
import { isBlockingIssue, type CartIssue, type CartLine } from "@/server/cart/cart";
import { CartLineControls } from "./cart-line-controls";

const text = copy.line;

function issueText(issue: CartIssue): string {
  switch (issue.kind) {
    case "unavailable":
      return copy.issues.unavailable;
    case "out_of_stock":
      return copy.issues.outOfStock;
    case "below_moq":
      return copy.issues.belowMoq(issue.moq);
    case "above_stock":
      return copy.issues.aboveStock(issue.available);
  }
}

/** One cart line: product, the viewer's price, quantity, total and any problem. */
export function CartLineItem({ line, guest = false }: { line: CartLine; guest?: boolean }) {
  const issueId = `cart-issue-${line.productId}`;
  const limitsId = `cart-limits-${line.productId}`;
  const describedBy = [line.issue ? issueId : null, line.moq > 1 ? limitsId : null]
    .filter(Boolean)
    .join(" ") || undefined;
  const href = `/products/${line.slug}`;
  const tierLabel =
    line.tier === "bulk" ? text.bulkPrice : line.tier === "professional" ? text.professionalPrice : null;

  return (
    <li>
      <Link href={href} tabIndex={-1} aria-hidden className="svs-art svs-tone-tabs">
        <ProductVisual image={line.image} glyph={line.glyph} className="text-3xl" />
      </Link>
      <div>
        <small>{[line.brandName, line.formName].filter(Boolean).join(" · ")}</small>
        <h3>
          <Link href={href}>{line.name}</Link>
        </h3>
        <p>{text.packSize(line.packSize)}</p>
        <span className="svs-cartlineprice">
          {text.unitPrice(formatPaise(line.unitPaise))}
          {line.unitPaise < line.mrpPaise && (
            <>
              {" "}
              <s>
                <span className="sr-only">{catalogue.card.mrp} </span>
                {formatPaise(line.mrpPaise)}
              </s>
              {!guest &&
                ` · ${catalogue.card.percentOff(
                  Math.round(((line.mrpPaise - line.unitPaise) / line.mrpPaise) * 100),
                )}`}
            </>
          )}
          {tierLabel && ` · ${tierLabel}`}
          {line.isSample && ` · ${catalogue.card.sample}`}
          {!isBlockingIssue(line.issue) && ` · ${formatPaise(line.lineTotalPaise)}`}
        </span>
        <CartLineControls
          productId={line.productId}
          name={line.name}
          quantity={line.quantity}
          moq={line.moq}
          available={line.available}
          removeOnly={isBlockingIssue(line.issue)}
          describedBy={describedBy}
        />
        {line.moq > 1 && (
          <p id={limitsId} className="svs-note">
            {text.moq(line.moq)}
          </p>
        )}
        {line.issue && (
          <p id={issueId} className="svs-note" role="alert">
            {issueText(line.issue)}
          </p>
        )}
      </div>
    </li>
  );
}
