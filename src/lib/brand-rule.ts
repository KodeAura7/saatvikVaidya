// The Top Brands professional discount rule as the admin brand form edits it
// (percent / percent above the threshold / threshold in rupees), shared by the
// form (live example and warning) and the server (which checks everything
// again). The stored form is three nullable Brand columns; see
// src/server/pricing/rules.ts for how they are used. No "server-only" import:
// client components use it too.

import { formatPaise, rupeesToPaise } from "./format";

/** Most the threshold can be: keeps the paise inside the INT column. */
export const brandRuleMaxThresholdRupees = 10_000_000;

export type BrandRuleText = {
  percent: string;
  abovePercent: string;
  thresholdRupees: string;
};

export type BrandRuleField = "percent" | "abovePercent" | "thresholdRupees";

/** Why a field was refused; the server maps these to messages. */
export type BrandRuleProblem = "percent" | "needsPercent" | "needsPair" | "threshold" | "needsThreshold";

export type BrandRuleValue = {
  percent: number;
  abovePercent: number | null;
  thresholdPaise: number | null;
};

export type BrandRuleParse =
  | { ok: true; rule: BrandRuleValue | null }
  | { ok: false; errors: Partial<Record<BrandRuleField, BrandRuleProblem>> };

const blank = (text: string) => text.trim() === "";

function wholePercent(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n <= 100 ? n : null;
}

/**
 * Reads the three form values. All blank is "no brand rule" (null). Otherwise
 * the first rate is required; the above rate and threshold come together (or
 * both stay blank for a flat rate), and the threshold is a positive rupee
 * amount with at most two decimals.
 */
export function parseBrandRule(text: BrandRuleText): BrandRuleParse {
  const none = blank(text.percent) && blank(text.abovePercent) && blank(text.thresholdRupees);
  if (none) return { ok: true, rule: null };

  const errors: Partial<Record<BrandRuleField, BrandRuleProblem>> = {};
  let percent: number | null = null;
  let abovePercent: number | null = null;
  let thresholdPaise: number | null = null;

  if (blank(text.percent)) errors.percent = "needsPercent";
  else {
    percent = wholePercent(text.percent);
    if (percent === null) errors.percent = "percent";
  }

  const hasAbove = !blank(text.abovePercent);
  const hasThreshold = !blank(text.thresholdRupees);
  if (hasAbove) {
    abovePercent = wholePercent(text.abovePercent);
    if (abovePercent === null) errors.abovePercent = "percent";
  }
  if (hasThreshold) {
    thresholdPaise = rupeesToPaise(text.thresholdRupees);
    if (
      thresholdPaise === null ||
      thresholdPaise <= 0 ||
      thresholdPaise > brandRuleMaxThresholdRupees * 100
    ) {
      errors.thresholdRupees = "threshold";
    }
  }
  if (hasAbove && !hasThreshold) errors.thresholdRupees ??= "needsThreshold";
  if (hasThreshold && !hasAbove) errors.abovePercent ??= "needsPair";

  if (Object.keys(errors).length > 0 || percent === null) return { ok: false, errors };
  return { ok: true, rule: { percent, abovePercent, thresholdPaise } };
}

/** The rate at this cart MRP (paise): the first rate at exactly the threshold. */
export function brandRuleRateAt(rule: BrandRuleValue, cartMrpPaise: number): number {
  if (rule.abovePercent === null || rule.thresholdPaise === null) return rule.percent;
  return cartMrpPaise > rule.thresholdPaise ? rule.abovePercent : rule.percent;
}

/**
 * The example line shown under the fields, or null when there is nothing to
 * show: "Cart MRP ₹10,000 → 35%; ₹10,001 → 40%". `words` builds the sentence (it lives in src/content).
 */
export function brandRuleExample(
  rule: BrandRuleValue | null,
  words: { flat: (percent: number) => string; stepped: (atRupees: string, atRate: number, overRupees: string, overRate: number) => string },
): string | null {
  if (!rule) return null;
  if (rule.abovePercent === null || rule.thresholdPaise === null) return words.flat(rule.percent);
  const at = formatPaise(rule.thresholdPaise);
  // The next amount over: a whole-rupee threshold is passed at Rs 1 more, otherwise at 1 paisa more.
  const over = formatPaise(rule.thresholdPaise + (rule.thresholdPaise % 100 === 0 ? 100 : 1));
  return words.stepped(at, rule.percent, over, rule.abovePercent);
}

/** True when the above-threshold rate is lower than the first rate (allowed, but unusual). */
export function brandRuleStepsDown(rule: BrandRuleValue | null): boolean {
  return !!rule && rule.abovePercent !== null && rule.abovePercent < rule.percent;
}
