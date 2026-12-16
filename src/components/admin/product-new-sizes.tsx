"use client";

import { useState, type MouseEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";
import { TextField, type useFormValues } from "./form-fields";

const form = copy.catalogue.form;

type Values = ReturnType<typeof useFormValues>;

/** The same list as the quick picks, offered while typing a pack size. */
export const PACK_SIZE_LIST_ID = "pack-size-suggestions";

export function PackSizeSuggestions() {
  return (
    <datalist id={PACK_SIZE_LIST_ID}>
      {form.packSizeSuggestions.map((pack) => (
        <option key={pack} value={pack} />
      ))}
    </datalist>
  );
}

/** Buttons under the pack size field that fill in a common size. */
export function PackSizeQuickPicks({ name }: { name: string }) {
  function pick(event: MouseEvent<HTMLButtonElement>, pack: string) {
    const input = event.currentTarget.form?.elements.namedItem(name);
    if (input instanceof HTMLInputElement) {
      input.value = pack;
      input.focus();
    }
  }
  return (
    <div className="-mt-2 sm:col-span-2">
      <p className="text-xs font-extrabold text-muted">{form.packSizeQuick}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {form.packSizeSuggestions.map((pack) => (
          <button
            key={pack}
            type="button"
            onClick={(event) => pick(event, pack)}
            className="min-h-9 rounded-full border border-line bg-surface px-3 text-small font-semibold text-ink hover:border-brand/60 hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span className="sr-only">{form.packSizeQuickPrefix} </span>
            {pack}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Row indexes from a failed save's values (`sizes.<n>.<field>`). */
function submittedRows(
  submitted: Record<string, string> | undefined,
  max: number,
): number[] {
  if (!submitted) return [];
  const rows = new Set<number>();
  for (const [key, value] of Object.entries(submitted)) {
    const match = /^sizes\.(\d{1,2})\./.exec(key);
    if (match && value.trim() !== "" && Number(match[1]) < max)
      rows.add(Number(match[1]));
  }
  return [...rows].sort((a, b) => a - b);
}

/**
 * "Other sizes" on the Add a product form: more packs of the same medicine,
 * each with its own pack size and prices. Saved as sizes of the new product
 * (src/server/admin/product-sizes.ts, parseNewProductSizes).
 */
export function NewProductSizes({
  values,
  submitted,
  brandEligible,
  max,
}: {
  values: Values;
  submitted: Record<string, string> | undefined;
  brandEligible: boolean;
  max: number;
}) {
  const [rows, setRows] = useState<number[]>(() =>
    submittedRows(submitted, max),
  );
  const free = Array.from({ length: max }, (_, index) => index).find(
    (index) => !rows.includes(index),
  );

  return (
    <div className="flex flex-col gap-4 sm:col-span-2">
      <p className="text-small text-muted">{form.sizesHelp}</p>
      {rows.length === 0 && (
        <p className="text-small text-muted">{form.sizesEmpty}</p>
      )}
      {rows.length > 0 && brandEligible && (
        <p className="text-small text-muted">{form.sizesBrandHelp}</p>
      )}
      {rows.map((index, position) => {
        // Size 1 is the pack above; these start at 2.
        const n = position + 2;
        const field = (key: string) => `sizes.${index}.${key}`;
        return (
          <div
            key={index}
            data-testid="new-size-row"
            className="rounded-lg border border-line p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-heading text-base font-extrabold text-ink">
                {form.sizeTitle(n)}
              </h3>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label={form.removeSize(n)}
                onClick={() => setRows(rows.filter((row) => row !== index))}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <TextField
                name={field("packSize")}
                label={form.sizePack(n)}
                values={values}
                maxLength={60}
                list={PACK_SIZE_LIST_ID}
                placeholder={copy.catalogue.sizes.packSizePlaceholder}
                required
              />
              <TextField
                name={field("mrp")}
                label={form.sizeMrp(n)}
                values={values}
                inputMode="decimal"
                maxLength={14}
                required
              />
              <TextField
                name={field("professional")}
                label={form.sizeProfessional(n)}
                values={values}
                inputMode="decimal"
                maxLength={14}
                required
              />
              {(brandEligible ||
                values.error(field("brandPrice")) ||
                values.error(field("brandMinQty"))) && (
                <>
                  <TextField
                    name={field("brandPrice")}
                    label={form.sizeBrandPrice(n)}
                    values={values}
                    inputMode="decimal"
                    maxLength={14}
                    required
                  />
                  <TextField
                    name={field("brandMinQty")}
                    label={form.sizeBrandMin(n)}
                    values={values}
                    inputMode="numeric"
                    maxLength={5}
                    required
                  />
                </>
              )}
            </div>
          </div>
        );
      })}
      <div>
        {free === undefined ? (
          <p className="text-small text-muted">{form.sizesMax(max)}</p>
        ) : (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setRows([...rows, free])}
          >
            <Plus aria-hidden className="size-4" />
            {form.addSize}
          </Button>
        )}
      </div>
    </div>
  );
}
