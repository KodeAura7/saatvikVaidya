import type { ReactNode } from "react";
import { cart as copy } from "@/content/cart";
import { coins as coinCopy } from "@/content/coins";
import { cn } from "@/lib/cn";
import { formatPaise } from "@/lib/format";
import type { OrderTotals } from "@/server/checkout/totals";

const text = copy.summary;

export type SummaryItem = { key: string | number; name: string; detail: string; totalPaise: number };

export type OrderSummaryProps = {
  totals: Pick<
    OrderTotals,
    "subtotalPaise" | "gst" | "shippingPaise" | "totalPaise"
  > &
    Partial<Pick<OrderTotals, "coinDiscountPaise">> &
    Partial<Pick<OrderTotals, "freeFromPaise" | "toFreeShippingPaise">>;
  /** Lines to list above the totals (checkout and confirmation). */
  items?: SummaryItem[];
  itemsLabel?: string;
  title?: string;
  /** The Saatvik Coins this order earns (CoinsEarnNote), under the totals. */
  coinsNote?: ReactNode;
  /** Hide the "checked again at checkout" note (on placed orders). */
  hideNote?: boolean;
  /** Buttons and notes under the totals. */
  children?: ReactNode;
  className?: string;
};

/**
 * Items total, the GST inside it by rate, delivery and the total. Prices
 * include GST, so the GST rows are "includes", not added on top.
 */
export function OrderSummary({
  totals,
  items,
  itemsLabel,
  title = text.title,
  hideNote = false,
  coinsNote,
  children,
  className,
}: OrderSummaryProps) {
  return (
    <section aria-labelledby="order-summary-title" className={cn("svs-summarybox", className)}>
      <h2 id="order-summary-title">{title}</h2>

      {items && items.length > 0 && (
        <ul aria-label={itemsLabel} className="svs-summaryitems">
          {items.map((item) => (
            <li key={item.key}>
              <span>
                <b>{item.name}</b>
                <small>{item.detail}</small>
              </span>
              <strong>{formatPaise(item.totalPaise)}</strong>
            </li>
          ))}
        </ul>
      )}

      <dl className="svs-batchquote">
        <div>
          <dt>{text.subtotal}</dt>
          <dd>{formatPaise(totals.subtotalPaise)}</dd>
        </div>
        {totals.gst.map((group) => (
          <div key={group.rate}>
            <dt>{text.gstAt(group.rate)}</dt>
            <dd>{formatPaise(group.taxPaise)}</dd>
          </div>
        ))}
        {totals.coinDiscountPaise ? (
          <div>
            <dt>{coinCopy.order.row}</dt>
            <dd>−{formatPaise(totals.coinDiscountPaise)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{text.shipping}</dt>
          <dd>{totals.shippingPaise === 0 ? text.free : formatPaise(totals.shippingPaise)}</dd>
        </div>
        <div className="svs-total">
          <dt>{text.total}</dt>
          <dd>{formatPaise(totals.totalPaise)}</dd>
        </div>
      </dl>

      {totals.toFreeShippingPaise ? (
        <p className="svs-verifynote">{text.addForFree(formatPaise(totals.toFreeShippingPaise))}</p>
      ) : null}
      {coinsNote}
      {!hideNote && <p className="svs-note">{text.pricesNote}</p>}

      {children && <div className="svs-summaryactions">{children}</div>}
    </section>
  );
}
