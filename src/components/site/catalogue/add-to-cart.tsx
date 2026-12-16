"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { addToCartAction, type CartActionResult } from "@/app/(site)/cart/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { QuantityStepper } from "@/components/site/cart/quantity-stepper";
import { cart as copy } from "@/content/cart";
import { formatPaise } from "@/lib/format";
import { MAX_QUANTITY_INPUT } from "@/lib/orders";

const text = copy.add;

export type AddToCartProps = {
  productId: number;
  name: string;
  /** Minimum order quantity: the starting quantity. */
  moq: number;
  /** Units left when stock is low; otherwise unknown here (the server checks). */
  left: number | null;
  outOfStock: boolean;
  phone: string;
  /** "MRP total · N packs" line under the quantity. */
  totalLine?: { unitPaise: number };
};

const minLine = (moq: number) => `Minimum: ${moq} packs`;

/**
 * Quantity and "Add to cart" on the product page. The server checks MOQ and
 * stock again and answers with a message if the quantity can't be added.
 * One per page (fixed ids).
 */
export function AddToCart({ productId, name, moq, left, outOfStock, phone, totalLine }: AddToCartProps) {
  const [quantity, setQuantity] = useState(moq);
  const [result, setResult] = useState<CartActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  if (outOfStock) {
    return (
      <div className="svs-configurator">
        <button type="button" disabled aria-describedby="add-to-cart-note" className="svs-btn svs-primary">
          {text.outOfStock}
        </button>
        <p id="add-to-cart-note" className="svs-note">
          {text.outOfStockLine(phone)}
        </p>
      </div>
    );
  }

  const add = () =>
    startTransition(async () => {
      setResult(await addToCartAction({ productId, quantity }));
    });

  return (
    <div className="svs-configurator">
      <div className="svs-qtyrow">
        <div className="svs-field">
          <label htmlFor="add-to-cart-quantity">{text.quantity}</label>
          <QuantityStepper
            id="add-to-cart-quantity"
            look="joined"
            className="w-40"
            label={copy.line.quantityFor(name)}
            decreaseLabel={copy.line.decrease(name)}
            increaseLabel={copy.line.increase(name)}
            value={quantity}
            min={moq}
            max={left ?? MAX_QUANTITY_INPUT}
            onCommit={(value) => {
              setQuantity(value);
              setResult(null);
            }}
          />
        </div>
        {moq > 1 && <small className="co-min">{minLine(moq)}</small>}
      </div>
      {totalLine && (
        <div className="svs-batchquote" aria-live="polite">
          <div>
            <span>{`MRP total · ${quantity} ${quantity === 1 ? "pack" : "packs"}`}</span>
            <b>{formatPaise(totalLine.unitPaise * quantity)}</b>
          </div>
        </div>
      )}
      <button type="button" className="svs-btn svs-primary" disabled={pending} onClick={add}>
        {text.button}
      </button>
      <div aria-live="polite">
        {result?.ok && (
          <p className="svs-note">
            <CircleCheck aria-hidden width={16} height={16} style={{ display: "inline", marginRight: 6 }} />
            {text.addedLine(name)}{" "}
            <Link href="/cart">{text.viewCart}</Link>
          </p>
        )}
      </div>
      {result && !result.ok && <FormAlert>{result.message}</FormAlert>}
    </div>
  );
}
