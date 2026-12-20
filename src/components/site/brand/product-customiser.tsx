"use client";

import { useState } from "react";
import Link from "next/link";
import { ButtonArrow, buttonClasses } from "@/components/ui/button";
import { QuantityStepper } from "@/components/site/cart/quantity-stepper";
import { ProductVisual } from "@/components/site/catalogue/product-visual";
import { brand as copy } from "@/content/brand";
import {
  brandLineTotal,
  brandUnitPriceFor,
  maxBrandQuantity,
  snapBrandQuantity,
  type BrandTerms,
} from "@/lib/brand";
import type { BrandVariant } from "@/lib/brand-theme";
import { formatPaise } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { ProductImageView } from "@/server/catalogue/products";
import { ThemedPack } from "./themed-pack";

const text = copy.customise;

/**
 * A product's page (v10 `svs-detail`): the pack preview on the left, the
 * product's facts on the right (the `children`), then our label variants
 * (one small pack per variant, a radio group that also works with the
 * keyboard) and the button that puts the product in the Launch cart with
 * that variant and goes on to the quantity step. The big preview is the
 * admin's photo for the chosen variant, else the product photo, else the
 * drawn pack. `action` is a server action; with no `action` (signed out)
 * the button is a sign-in link.
 */
export function ProductCustomiser({
  productId,
  name,
  detail,
  variants,
  initialTheme,
  terms,
  initialQuantity,
  photos = {},
  image,
  glyph,
  action,
  signInHref,
  children,
}: {
  productId: number;
  name: string;
  /** "Tablet • 60 tabs". */
  detail: string;
  /** The product's label variants, in order (at least one). */
  variants: BrandVariant[];
  /** The key of the variant picked first. */
  initialTheme: string;
  /** The product's batch rules, for the quantity and its price. */
  terms: BrandTerms;
  /** The quantity first shown: the one already in the cart, else the minimum. */
  initialQuantity: number;
  /** The admin's photo per variant key; variants left out show the product photo. */
  photos?: Record<string, { src: string; alt: string }>;
  /** The product's own photo, and its form's mark when there is none. */
  image: ProductImageView | null;
  glyph: string | null;
  action: ((formData: FormData) => Promise<void>) | null;
  signInHref: string;
  /** The product's facts, drawn on the right above the variants. */
  children: React.ReactNode;
}) {
  const [theme, setTheme] = useState(initialTheme);
  const [quantity, setQuantity] = useState(initialQuantity);
  const max = Math.max(terms.minQty, maxBrandQuantity(terms));
  const unit = brandUnitPriceFor(terms, quantity);
  const saved = terms.unitPricePaise - unit;
  const batches = [
    { minQty: terms.minQty, unitPricePaise: terms.unitPricePaise },
    ...terms.tiers,
  ];
  const count = (n: number) => new Intl.NumberFormat("en-IN").format(n);
  const style =
    variants.find((variant) => variant.key === theme)?.style ?? "classic-green";
  const photo = photos[theme];
  const renderOption = (option: BrandVariant, rail = false) => {
    const position =
      variants.findIndex((variant) => variant.key === option.key) + 1;
    const active = option.key === theme;
    return (
      <button
        key={option.key}
        type="button"
        role="radio"
        aria-checked={active}
        onClick={() => setTheme(option.key)}
        className={cn(
          "flex shrink-0 snap-start flex-col items-center rounded-lg border-2 bg-surface-alt text-center font-bold text-ink transition focus-visible:ring-3 focus-visible:ring-brand/20",
          rail
            ? "relative size-14 justify-center p-0.5 text-[0.7rem]"
            : "w-22 gap-1.5 p-2 text-xs",
          active
            ? "border-brand bg-brand-soft"
            : "border-line hover:border-brand/50",
        )}
      >
        {photos[option.key] ? (
          // Decorative copy of the big picture; the name labels the button.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photos[option.key]?.src}
            alt=""
            loading="lazy"
            className="aspect-square w-full max-w-17 object-contain"
          />
        ) : (
          <ThemedPack
            theme={option.style}
            name={name}
            detail={detail}
            size="sm"
            className={rail ? "w-8" : "w-14"}
          />
        )}
        {rail ? (
          <>
            <span className="sr-only">{option.name}</span>
            <span
              aria-hidden="true"
              className="absolute right-0 bottom-0 rounded-tl-md bg-brand-soft px-1 text-[0.65rem]"
            >
              {position}
            </span>
          </>
        ) : (
          <span className="w-full [overflow-wrap:anywhere]">{option.name}</span>
        )}
      </button>
    );
  };
  return (
    <article className="svs-detail">
      <div className="svs-designview">
        <div className="svs-designstage">
          <div
            role="radiogroup"
            aria-label={text.variantLabel}
            className="svs-variantrail"
          >
            {variants.map((option) => renderOption(option, true))}
          </div>
          <div className="svs-art svs-art-big svs-tone-tabs">
            {photo ? (
              // Plain <img>: our own image route, already sized by the admin.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={theme}
                src={photo.src}
                alt={photo.alt}
                decoding="async"
              />
            ) : image ? (
              <ProductVisual image={image} glyph={glyph} loading="eager" />
            ) : (
              <ThemedPack
                theme={style}
                name={name}
                detail={detail}
                size="md"
                className="max-w-[200px]"
              />
            )}
            <span className="svs-rep">{text.previewBadge}</span>
          </div>
        </div>
        <small>
          {text.designView}
          <span className="svs-designcount">
            {" · "}
            {Math.max(
              1,
              variants.findIndex((variant) => variant.key === theme) + 1,
            )}{" "}
            / {variants.length}
          </span>
        </small>
        <p className="svs-proofcaption">{text.designNote}</p>
      </div>

      <div className="svs-detailcopy">
        {children}
        {/* Choose your batch: the minimum and each bulk tier; picking one sets the quantity. */}
        <fieldset className="svs-slabs">
          <legend>{text.batchTitle}</legend>
          <div>
            {batches.map((batch, index) => {
              const target = snapBrandQuantity(batch.minQty, terms);
              const reached =
                batches.filter((other) => quantity >= other.minQty).length - 1;
              return (
                <button
                  key={batch.minQty}
                  type="button"
                  aria-pressed={index === Math.max(0, reached)}
                  onClick={() => setQuantity(target)}
                >
                  <strong>{count(batch.minQty)}</strong>
                  <small>
                    {index === 0
                      ? text.batchMin(batch.minQty)
                      : text.batchSave(
                          Math.round(
                            (1 - batch.unitPricePaise / terms.unitPricePaise) *
                              100,
                          ),
                        )}
                  </small>
                </button>
              );
            })}
          </div>
        </fieldset>
        {/* The variant picker: one small pack per variant with its name. */}
        <div className="svs-field svs-variantdesktop">
          <span id="variant-label">{text.variantLabel}</span>
          <div
            role="radiogroup"
            aria-labelledby="variant-label"
            className="flex max-w-full snap-x gap-2 overflow-x-auto pb-2"
          >
            {variants.map((option) => renderOption(option))}
          </div>
        </div>
        <form action={action ?? undefined} className="svs-configurator">
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="theme" value={theme} />
          <input type="hidden" name="quantity" value={quantity} />
          <div className="svs-qtyrow">
            <div className="svs-field">
              <span id="quantity-label">{text.quantityTitle}</span>
              <QuantityStepper
                id="launch-product-quantity"
                label={text.quantityTitle}
                decreaseLabel={copy.cart.decrease(name, terms.minQty)}
                increaseLabel={copy.cart.increase(name, terms.minQty)}
                value={quantity}
                min={terms.minQty}
                max={max}
                step={terms.minQty}
                normalize={(typed) =>
                  snapBrandQuantity(Math.floor(typed), terms)
                }
                onCommit={setQuantity}
                describedBy="quantity-min"
                className="[&_input]:w-24"
              />
            </div>
            <small id="quantity-min" className="co-min">
              {text.quantityMin(terms.minQty)}
            </small>
          </div>
          <div className="svs-batchquote" aria-live="polite">
            <div>
              <span>{text.yourRate}</span>
              <b>{formatPaise(unit)}</b>
            </div>
            {saved > 0 && (
              <div className="svs-savings">
                <span>
                  {text.batchSave(
                    Math.round((saved / terms.unitPricePaise) * 100),
                  )}
                </span>
                <b>{formatPaise(saved * quantity)}</b>
              </div>
            )}
            <div>
              <span>{text.batchTotal(quantity)}</span>
              <b>{formatPaise(brandLineTotal(terms, quantity))}</b>
            </div>
          </div>
          {action ? (
            <button type="submit" className={buttonClasses({ size: "lg" })}>
              {text.continue}
              <ButtonArrow />
            </button>
          ) : (
            <Link href={signInHref} className={buttonClasses({ size: "lg" })}>
              {text.signIn}
              <ButtonArrow />
            </Link>
          )}
        </form>
        <p className="svs-note">{text.next}</p>
      </div>
    </article>
  );
}
