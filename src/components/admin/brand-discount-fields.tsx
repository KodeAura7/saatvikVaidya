"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { admin as copy } from "@/content/admin";
import {
  brandRuleExample,
  brandRuleStepsDown,
  parseBrandRule,
} from "@/lib/brand-rule";
import type { useFormValues } from "./form-fields";

const text = copy.brands.form.discount;

/**
 * The Top Brands professional discount rule: two rates and the cart MRP
 * threshold between them, with a live read-only example. All three empty
 * means no brand rule.
 */
export function BrandDiscountFields({
  values,
}: {
  values: ReturnType<typeof useFormValues>;
}) {
  const [percent, setPercent] = useState(values.text("proDiscountPercent"));
  const [abovePercent, setAbovePercent] = useState(values.text("proDiscountAbovePercent"));
  const [thresholdRupees, setThresholdRupees] = useState(values.text("proDiscountThresholdRupees"));

  const parsed = parseBrandRule({ percent, abovePercent, thresholdRupees });
  const rule = parsed.ok ? parsed.rule : null;
  const example = brandRuleExample(rule, {
    flat: text.exampleFlat,
    stepped: text.exampleStepped,
  });

  return (
    <>
      <p className="text-small text-muted sm:col-span-2">{text.intro}</p>
      <Input
        name="proDiscountPercent"
        label={text.percent}
        help={text.percentHelp}
        error={values.error("proDiscountPercent")}
        inputMode="numeric"
        autoComplete="off"
        value={percent}
        onChange={(event) => setPercent(event.target.value)}
        maxLength={3}
        optional
      />
      <Input
        name="proDiscountAbovePercent"
        label={text.abovePercent}
        help={text.abovePercentHelp}
        error={values.error("proDiscountAbovePercent")}
        inputMode="numeric"
        autoComplete="off"
        value={abovePercent}
        onChange={(event) => setAbovePercent(event.target.value)}
        maxLength={3}
        optional
      />
      <Input
        name="proDiscountThresholdRupees"
        label={text.thresholdRupees}
        help={text.thresholdRupeesHelp}
        error={values.error("proDiscountThresholdRupees")}
        inputMode="decimal"
        autoComplete="off"
        value={thresholdRupees}
        onChange={(event) => setThresholdRupees(event.target.value)}
        maxLength={20}
        wrapperClassName="sm:col-span-2"
        optional
      />
      <div
        className="rounded-md border border-line bg-surface-alt p-3.5 text-small text-ink sm:col-span-2"
        aria-live="polite"
        data-testid="brand-rule-example"
      >
        <span className="font-semibold">{text.exampleLabel}: </span>
        {example ?? (parsed.ok ? text.noRule : "…")}
        {brandRuleStepsDown(rule) && (
          <p role="status" className="mt-2 font-semibold text-danger">
            {text.warnStepsDown}
          </p>
        )}
      </div>
    </>
  );
}
