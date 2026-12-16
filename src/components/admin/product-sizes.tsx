"use client";

import { useActionState } from "react";
import Link from "next/link";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";
import { formatPaise } from "@/lib/format";
import { idleForm, type FormState } from "@/server/admin/form";
import type { AdminSizes, SizeNotice } from "@/server/admin/product-sizes";
import { SelectField, TextField, useFormValues } from "./form-fields";
import { SubmitButton } from "@/components/admin/submit-button";

const text = copy.catalogue.sizes;

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

const noticeTexts: Record<SizeNotice, string> = {
  "size-added": text.notices.added,
  "size-linked": text.notices.linked,
  "size-unlinked": text.notices.unlinked,
  "size-main": text.notices.main,
  "size-stale": text.errors.stale,
  "size-partial": text.errors.partial,
};
const errorNotices: SizeNotice[] = ["size-stale", "size-partial"];

/**
 * The Sizes panel on a product's edit page: the packs of this medicine (each
 * its own product with its own prices and stock), with "Make main" and
 * "Unlink", then "Add a size" (a copy with a new pack and prices) and "Link
 * an existing product".
 */
export function ProductSizes({
  productId,
  data,
  notice,
  addAction,
  linkAction,
  changeAction,
}: {
  productId: number;
  data: AdminSizes;
  notice: SizeNotice | null;
  addAction: Action;
  linkAction: Action;
  changeAction: (formData: FormData) => Promise<void>;
}) {
  const [addState, add, adding] = useActionState(addAction, idleForm);
  const [linkState, link, linking] = useActionState(linkAction, idleForm);
  const addValues = useFormValues({}, addState);
  const linkValues = useFormValues({}, linkState);
  const grouped = data.sizes.length > 1;
  const noticeText = notice ? noticeTexts[notice] : null;

  return (
    <section
      id="sizes"
      aria-labelledby="sizes-title"
      className="mt-6 rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <h2 id="sizes-title" className="text-h3 text-ink">
        {text.title}
      </h2>
      <p className="mt-1 text-small text-muted">{text.description}</p>
      <p className="mt-1 text-small">
        <Link href="/admin/inventory/b2c" className="font-bold text-brand hover:underline">
          {text.inventoryLink}
        </Link>
      </p>
      {noticeText && (
        <FormAlert tone={notice && errorNotices.includes(notice) ? "error" : "success"} className="mt-4">
          {noticeText}
        </FormAlert>
      )}

      {grouped ? (
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
          {data.sizes.map((size) => {
            const current = size.id === productId;
            return (
              <li
                key={size.id}
                data-testid="size-row"
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-ink">{size.packSize}</span>
                    {size.main && <Badge variant="brand">{text.main}</Badge>}
                    {current && <Badge variant="orange">{text.current}</Badge>}
                    {!size.active && <Badge variant="gold">{text.hidden}</Badge>}
                  </p>
                  <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-small text-muted">
                    <div className="flex gap-1">
                      <dt>{text.columns.mrp}</dt>
                      <dd className="font-semibold text-ink">{formatPaise(size.mrpPaise)}</dd>
                    </div>
                    <div className="flex gap-1">
                      <dt>{text.columns.professional}</dt>
                      <dd className="font-semibold text-ink">{formatPaise(size.professionalPricePaise)}</dd>
                    </div>
                    {size.brandUnitPricePaise !== null && (
                      <div className="flex gap-1">
                        <dt>{text.columns.brand}</dt>
                        <dd className="font-semibold text-ink">{formatPaise(size.brandUnitPricePaise)}</dd>
                      </div>
                    )}
                    <div className="flex gap-1">
                      <dt>{text.columns.stock}</dt>
                      <dd className="font-semibold text-ink">
                        {size.stock === null ? text.noStock : size.stock.madeToOrder ? text.madeToOrder : size.stock.available}
                      </dd>
                    </div>
                    {size.brandMinQty !== null && (
                      <div className="flex gap-1">
                        <dt>{text.columns.min}</dt>
                        <dd className="font-semibold text-ink">{size.brandMinQty}</dd>
                      </div>
                    )}
                  </dl>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!current && (
                    <Link
                      href={`/admin/catalogue/${size.id}/edit`}
                      aria-label={text.edit(size.packSize)}
                      className="inline-flex min-h-11 items-center rounded-sm border border-line px-3 text-small font-bold text-brand hover:border-brand/60"
                    >
                      {copy.common.edit}
                    </Link>
                  )}
                  <form action={changeAction} className="contents">
                    <input type="hidden" name="sizeId" value={size.id} />
                    {!size.main && (
                      <SubmitButton
                        type="submit"
                        name="change"
                        value="main"
                        variant="secondary"
                        size="sm"
                        aria-label={text.makeMainLabel(size.packSize)}
                      >
                        {text.makeMain}
                      </SubmitButton>
                    )}
                    <SubmitButton
                      type="submit"
                      name="change"
                      value="unlink"
                      variant="secondary"
                      size="sm"
                      aria-label={text.unlinkLabel(size.packSize)}
                    >
                      {text.unlink}
                    </SubmitButton>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-small text-muted">{text.single}</p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <form action={add} noValidate aria-labelledby="size-add-title" className="flex flex-col gap-3">
          <h3 id="size-add-title" className="font-heading text-base font-extrabold text-ink">
            {text.addTitle}
          </h3>
          <p className="text-small text-muted">{text.addHelp}</p>
          {addState.status !== "idle" && addState.message && (
            <FormAlert tone={addState.status === "success" ? "success" : "error"}>{addState.message}</FormAlert>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              name="packSize"
              label={text.packSize}
              placeholder={text.packSizePlaceholder}
              maxLength={60}
              values={addValues}
              required
            />
            <TextField name="mrp" label={text.mrp} inputMode="decimal" values={addValues} required />
            <TextField
              name="professional"
              label={text.professional}
              inputMode="decimal"
              values={addValues}
              required
            />
            {data.brandEligible && (
              <>
                <TextField
                  name="brandPrice"
                  label={text.brandPrice}
                  inputMode="decimal"
                  values={addValues}
                  required
                />
                <TextField
                  name="brandMinQty"
                  label={text.brandMinQty}
                  inputMode="numeric"
                  values={addValues}
                  required
                />
              </>
            )}
          </div>
          <div>
            <Button type="submit" loading={adding}>
              {text.add}
            </Button>
          </div>
        </form>

        <form action={link} noValidate aria-labelledby="size-link-title" className="flex flex-col gap-3">
          <h3 id="size-link-title" className="font-heading text-base font-extrabold text-ink">
            {text.linkTitle}
          </h3>
          <p className="text-small text-muted">{text.linkHelp}</p>
          {linkState.status !== "idle" && linkState.message && (
            <FormAlert tone={linkState.status === "success" ? "success" : "error"}>{linkState.message}</FormAlert>
          )}
          <SelectField
            name="sizeId"
            label={text.linkLabel}
            values={linkValues}
            options={[
              { value: "", label: text.linkChoose },
              ...data.linkable.map((product) => ({
                value: String(product.id),
                label: `${product.name} · ${product.packSize}`,
              })),
            ]}
          />
          <div>
            <Button type="submit" variant="secondary" loading={linking}>
              {text.link}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
