"use client";

import { useActionState, useEffect, useState, type FormEvent } from "react";
import { admin as copy } from "@/content/admin";
import { cn } from "@/lib/cn";
import { brand as brandCopy } from "@/content/brand";
import { MAX_BRAND_TIERS } from "@/lib/brand";
import {
  MAX_BULK_TIERS,
  MAX_NEW_SIZES,
  gstRates,
  medicineTypes,
  productSystems,
} from "@/lib/catalogue";
import { idleForm, type FormState } from "@/server/admin/form";
import {
  CheckboxField,
  FormActions,
  FormError,
  FormSection,
  SelectField,
  TextAreaField,
  TextField,
  useFormValues,
  type FieldValues,
} from "./form-fields";
import {
  NewProductSizes,
  PACK_SIZE_LIST_ID,
  PackSizeQuickPicks,
  PackSizeSuggestions,
} from "./product-new-sizes";

const text = copy.catalogue;
const brandText = brandCopy.catalogue;
const form = text.form;

type Option = { id: number; name: string; active: boolean };

export type ProductFormProps = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial: FieldValues;
  mode: "new" | "edit";
  options: {
    brands: Option[];
    forms: Option[];
    areas: Option[];
    labelSpecs: { id: number; name: string }[];
  };
};

/** A choice list; hidden brands and forms are marked so they're not picked by mistake. */
const choices = (placeholder: string, items: Option[], sorted = false) => [
  { value: "", label: placeholder },
  ...(sorted
    ? [...items].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      )
    : items
  ).map((item) => ({
    value: String(item.id),
    label: item.active ? item.name : `${item.name} (${copy.common.hidden})`,
  })),
];

/** The product form's id: the edit page's Save button (in the tab bar) submits it. */
export const PRODUCT_FORM_ID = "product-form";
/** Fired on `window` with `detail: boolean` while the product form is saving. */
export const PRODUCT_FORM_PENDING_EVENT = "product-form-pending";

export function ProductForm({
  action,
  initial,
  mode,
  options,
}: ProductFormProps) {
  const [state, formAction, pending] = useActionState(action, idleForm);
  // The edit page's Save button sits outside this form (in the tab bar), so it
  // is told through an event when a save is under way.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(PRODUCT_FORM_PENDING_EVENT, { detail: pending }));
  }, [pending]);
  const values = useFormValues(initial, state);
  const areasError = values.error("practiceAreaIds");
  const submitted = state.status === "error" ? state.values : undefined;
  // Build Your Brand details and the sizes' brand terms show only when the
  // product is open for branded orders (or a brand field has an error).
  const [brandEligible, setBrandEligible] = useState(() =>
    values.checked("brandEligible"),
  );
  // Prices may stay empty while the product is "Coming soon".
  const [comingSoon, setComingSoon] = useState(() => values.checked("comingSoon"));
  const onChange = (event: FormEvent<HTMLFormElement>) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.name === "comingSoon") {
      setComingSoon(target.checked);
    }
    if (target instanceof HTMLInputElement && target.name === "brandEligible") {
      setBrandEligible(target.checked);
    }
  };
  const filled = (names: string[]) =>
    names.some(
      (name) =>
        values.text(name).trim() !== "" || values.error(name) !== undefined,
    );
  const tierNames = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, index) => [
      `${prefix}.${index}.minQuantity`,
      `${prefix}.${index}.price`,
    ]).flat();
  const brandFieldNames = [
    "brandMinQty",
    "brandUnitPrice",
    "brandMaxMrp",
    "brandUnitLabel",
    ...tierNames("brandTiers", MAX_BRAND_TIERS),
  ];
  const showBrandDetails =
    brandEligible ||
    filled(brandFieldNames) ||
    values.error("brandEligible") !== undefined;
  const optional = { hint: form.optionalSection };

  return (
    <form
      id={PRODUCT_FORM_ID}
      action={formAction}
      onChange={onChange}
      noValidate
      className="mt-6 flex flex-col gap-5"
    >
      <PackSizeSuggestions />
      <FormError state={state} />

      <FormSection title={form.sections.basics}>
        <TextField
          name="name"
          label={form.name}
          values={values}
          maxLength={160}
          required
        />
        <TextField
          name="slug"
          label={form.slug}
          help={form.slugHelp}
          values={values}
          maxLength={120}
          optional
          autoCapitalize="none"
          spellCheck={false}
        />
        {/* Build Your Brand products are sold under the buyer's own brand, so they have none. */}
        {!brandEligible && (
          <SelectField
            name="brandId"
            label={form.brand}
            values={values}
            options={choices(form.chooseBrand, options.brands)}
            required
          />
        )}
        <SelectField
          name="formId"
          label={form.productForm}
          values={values}
          options={choices(form.chooseForm, options.forms, true)}
          required
        />
        <TextField
          name="packSize"
          label={form.packSize}
          help={
            <>
              {form.packSizeHelp}{" "}
              {mode === "new" ? form.packSizeMoreNew : form.packSizeMoreEdit}
            </>
          }
          values={values}
          maxLength={60}
          list={PACK_SIZE_LIST_ID}
          required
        />
        <PackSizeQuickPicks name="packSize" />
        <SelectField
          name="system"
          label={form.system}
          values={values}
          options={productSystems.map((key) => ({
            value: key,
            label: form.systems[key],
          }))}
        />
        <SelectField
          name="medicineType"
          label={form.medicineType}
          values={values}
          options={medicineTypes.map((key) => ({
            value: key,
            label: form.medicineTypes[key],
          }))}
        />
        <fieldset
          className="sm:col-span-2"
          aria-describedby="practice-areas-help"
        >
          <legend className="text-xs font-extrabold text-ink">
            {form.practiceAreas}
          </legend>
          <p id="practice-areas-help" className="mt-1 text-small text-muted">
            {form.practiceAreasHelp}
          </p>
          {options.areas.length === 0 ? (
            <p className="mt-2 text-small text-muted">{form.noPracticeAreas}</p>
          ) : (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {options.areas.map((area) => (
                <CheckboxField
                  key={area.id}
                  name={`area-${area.id}`}
                  label={
                    area.active
                      ? area.name
                      : `${area.name} (${copy.common.hidden})`
                  }
                  values={values}
                />
              ))}
            </div>
          )}
          {areasError && (
            <p className="mt-1.5 text-small font-medium text-danger">
              {areasError}
            </p>
          )}
        </fieldset>
      </FormSection>

      <FormSection title={form.sections.text}>
        <TextAreaField
          name="description"
          label={form.description}
          help={form.descriptionHelp}
          values={values}
          maxLength={5000}
          rows={5}
          required
          className="sm:col-span-2"
        />
        <TextAreaField
          name="ingredients"
          label={form.ingredients}
          values={values}
          maxLength={5000}
          optional
          className="sm:col-span-2"
        />
        <TextAreaField
          name="dosage"
          label={form.dosage}
          values={values}
          maxLength={5000}
          optional
          className="sm:col-span-2"
        />
      </FormSection>

      <FormSection title={form.sections.pricing}>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <CheckboxField name="comingSoon" label={form.comingSoon} values={values} />
          <p className="text-small text-muted">{form.comingSoonHelp}</p>
        </div>
        <TextField
          name="mrp"
          label={form.mrp}
          help={form.mrpHelp}
          values={values}
          inputMode="decimal"
          maxLength={14}
          required={!comingSoon}
          optional={comingSoon}
        />
        <TextField
          name="professionalPrice"
          label={form.professionalPrice}
          help={form.professionalPriceHelp}
          values={values}
          inputMode="decimal"
          maxLength={14}
          required={!comingSoon}
          optional={comingSoon}
        />
        <SelectField
          name="gstRate"
          label={form.gstRate}
          values={values}
          options={gstRates.map((rate) => ({
            value: String(rate),
            label: form.gstOption(rate),
          }))}
        />
        <TextField
          name="hsnCode"
          label={form.hsnCode}
          help={form.hsnCodeHelp}
          values={values}
          inputMode="numeric"
          maxLength={8}
          required
        />
      </FormSection>

      {mode === "new" && (
        <FormSection title={form.sections.sizes}>
          <NewProductSizes
            values={values}
            submitted={submitted}
            brandEligible={brandEligible}
            max={MAX_NEW_SIZES}
          />
        </FormSection>
      )}

      <FormSection
        title={form.sections.bulk}
        foldable={{
          ...optional,
          open: filled(tierNames("tiers", MAX_BULK_TIERS)),
        }}
      >
        <p className="text-small text-muted sm:col-span-2">{form.bulkHelp}</p>
        {Array.from({ length: MAX_BULK_TIERS }, (_, index) => (
          <div
            key={index}
            className="grid gap-3 border-t border-line pt-4 sm:col-span-2 sm:grid-cols-2 sm:gap-5"
          >
            <TextField
              name={`tiers.${index}.minQuantity`}
              label={form.tierMin(index + 1)}
              values={values}
              inputMode="numeric"
              maxLength={7}
              optional
            />
            <TextField
              name={`tiers.${index}.price`}
              label={form.tierPrice(index + 1)}
              values={values}
              inputMode="decimal"
              maxLength={14}
              optional
            />
          </div>
        ))}
      </FormSection>

      <FormSection title={form.sections.stock}>
        <TextField
          name="moq"
          label={form.moq}
          help={form.moqHelp}
          values={values}
          inputMode="numeric"
          maxLength={5}
          required
        />
      </FormSection>

      <FormSection
        title={brandText.section}
        foldable={{ ...optional, open: showBrandDetails }}
      >
        <p className="text-small text-muted sm:col-span-2">{brandText.help}</p>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <CheckboxField
            name="brandEligible"
            label={brandText.eligible}
            values={values}
          />
          {values.error("brandEligible") && (
            <p className="text-small font-medium text-danger">
              {values.error("brandEligible")}
            </p>
          )}
        </div>
        {/* Kept in the form while hidden, so unticking and ticking again loses nothing. */}
        <div
          className={cn(
            "grid gap-5 sm:col-span-2 sm:grid-cols-2",
            !showBrandDetails && "hidden",
          )}
        >
          <TextField
            name="brandMinQty"
            label={brandText.minQty}
            values={values}
            inputMode="numeric"
            maxLength={5}
            optional
          />
          <TextField
            name="brandUnitPrice"
            label={brandText.unitPrice}
            help={brandText.unitPriceHelp}
            values={values}
            inputMode="decimal"
            maxLength={14}
            optional
          />
          <TextField
            name="brandMaxMrp"
            label={brandText.maxMrp}
            help={brandText.maxMrpHelp}
            values={values}
            inputMode="decimal"
            maxLength={14}
            optional
          />
          <TextField
            name="brandUnitLabel"
            label={brandText.unitLabel}
            help={brandText.unitLabelHelp}
            values={values}
            maxLength={30}
            optional
          />
          <SelectField
            name="labelSpecId"
            label={brandText.labelSpec}
            help={brandText.labelSpecHelp}
            values={values}
            options={[
              { value: "", label: brandText.labelSpecGeneral },
              ...options.labelSpecs.map((spec) => ({
                value: String(spec.id),
                label: spec.name,
              })),
            ]}
          />
          <p className="border-t border-line pt-4 text-small text-muted sm:col-span-2">
            {brandText.tiersHelp}
          </p>
          {Array.from({ length: MAX_BRAND_TIERS }, (_, index) => (
            <div
              key={index}
              className="grid gap-3 sm:col-span-2 sm:grid-cols-2 sm:gap-5"
            >
              <TextField
                name={`brandTiers.${index}.minQuantity`}
                label={brandText.tierMin(index + 1)}
                values={values}
                inputMode="numeric"
                maxLength={6}
                optional
              />
              <TextField
                name={`brandTiers.${index}.price`}
                label={brandText.tierPrice(index + 1)}
                values={values}
                inputMode="decimal"
                maxLength={14}
                optional
              />
            </div>
          ))}
        </div>
      </FormSection>

      <FormSection
        title={form.sections.placement}
        // New products start shown, unfeatured and in the default order.
        foldable={
          mode === "new"
            ? {
                ...optional,
                open:
                  values.text("sortOrder") !== "0" ||
                  values.error("sortOrder") !== undefined ||
                  !values.checked("active") ||
                  values.checked("featured") ||
                  values.checked("isSample"),
              }
            : undefined
        }
      >
        <TextField
          name="sortOrder"
          label={copy.common.sortOrder}
          help={copy.common.sortOrderHelp}
          values={values}
          inputMode="numeric"
          maxLength={7}
        />
        <div className="flex flex-col gap-3">
          <CheckboxField name="active" label={form.active} values={values} />
          <CheckboxField
            name="featured"
            label={form.featured}
            values={values}
          />
          <CheckboxField
            name="isSample"
            label={form.isSample}
            values={values}
          />
        </div>
      </FormSection>

      {/* On the edit page Save and Cancel sit in the tab bar (see EditTabs). */}
      {mode === "new" && (
        <FormActions
          submitLabel={text.add}
          cancelHref="/admin/catalogue"
          pending={pending}
        />
      )}
    </form>
  );
}
