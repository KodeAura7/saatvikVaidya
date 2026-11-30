"use client";

import { useState } from "react";
import Link from "next/link";
import { ButtonArrow, buttonClasses } from "@/components/ui/button";
import { brand as copy } from "@/content/brand";
import type { BrandVariant } from "@/lib/brand-theme";
import { cn } from "@/lib/cn";
import { ThemedPack } from "./themed-pack";

const text = copy.customise;

/**
 * A product's page: the big pack that follows the chosen label variant (the
 * admin's photo for that variant when there is one, else the drawn pack in
 * the variant's colours), one small pack per variant with its name (a
 * sideways-scrolling radio group, so it also works with the keyboard) that
 * picks the variant, and the button that puts
 * the product in the Launch cart with that variant and goes on to the
 * quantity step. `action` is a server
 * action; with no `action` (signed out) the button is a sign-in link.
 */
export function ProductCustomiser({
  productId,
  name,
  detail,
  variants,
  initialTheme,
  photos = {},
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
  /** The admin's photo per variant key; variants left out show the drawn pack. */
  photos?: Record<string, { src: string; alt: string }>;
  action: ((formData: FormData) => Promise<void>) | null;
  signInHref: string;
  /** The product's facts, drawn between the pack and the variants. */
  children: React.ReactNode;
}) {
  const [theme, setTheme] = useState(initialTheme);
  const style = variants.find((variant) => variant.key === theme)?.style ?? "classic-green";
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div className="min-w-0">
        <div className="grid place-items-center rounded-2xl bg-brand-soft p-4 sm:p-6">
          {photos[theme] ? (
            // Plain <img>: our own image route, already sized by the admin.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={theme}
              src={photos[theme].src}
              alt={photos[theme].alt}
              decoding="async"
              className="aspect-square w-full max-w-[220px] rounded-xl object-contain sm:max-w-[280px]"
            />
          ) : (
            <ThemedPack theme={style} name={name} detail={detail} size="md" className="max-w-[200px] lg:max-w-60" />
          )}
        </div>
        {/* The variant picker: one small pack per variant with its name, in a
            row that scrolls sideways; picking one swaps the big picture. */}
        <div
          role="radiogroup"
          aria-label={text.variantLabel}
          className="mt-3 flex snap-x gap-2 overflow-x-auto pb-2"
        >
          {variants.map((option) => {
            const active = option.key === theme;
            return (
              <button
                key={option.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(option.key)}
                className={cn(
                  "flex w-22 shrink-0 snap-start flex-col items-center gap-1.5 rounded-lg border-2 bg-surface-alt p-2 text-center text-xs font-bold text-ink transition focus-visible:ring-3 focus-visible:ring-brand/20",
                  active ? "border-brand bg-brand-soft" : "border-line hover:border-brand/50",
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
                  <ThemedPack theme={option.style} name={name} detail={detail} size="sm" className="w-14" />
                )}
                <span className="line-clamp-2 w-full [overflow-wrap:anywhere]">{option.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        {children}
        <form action={action ?? undefined} className="flex flex-col gap-5">
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="theme" value={theme} />
          {action ? (
            <button type="submit" className={buttonClasses({ size: "lg", className: "w-full" })}>
              {text.continue}
              <ButtonArrow />
            </button>
          ) : (
            <Link href={signInHref} className={buttonClasses({ size: "lg", className: "w-full" })}>
              {text.signIn}
              <ButtonArrow />
            </Link>
          )}
        </form>
      </div>
    </div>
  );
}
