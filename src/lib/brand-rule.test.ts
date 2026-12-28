import { describe, expect, it } from "vitest";
import {
  brandRuleExample,
  brandRuleRateAt,
  brandRuleStepsDown,
  parseBrandRule,
} from "./brand-rule";

const text = (percent = "", abovePercent = "", thresholdRupees = "") => ({ percent, abovePercent, thresholdRupees });
const words = {
  flat: (p: number) => `${p}% always`,
  stepped: (at: string, a: number, over: string, b: number) => `${at} -> ${a}%; ${over} -> ${b}%`,
};

describe("parseBrandRule", () => {
  it("treats all blank as no brand rule", () => {
    expect(parseBrandRule(text())).toEqual({ ok: true, rule: null });
    expect(parseBrandRule(text("  ", " ", ""))).toEqual({ ok: true, rule: null });
  });

  it("reads two rates and a rupee threshold into paise", () => {
    expect(parseBrandRule(text("35", "40", "10000"))).toEqual({
      ok: true,
      rule: { percent: 35, abovePercent: 40, thresholdPaise: 1_000_000 },
    });
    expect(parseBrandRule(text("35", "40", "₹10,000.50"))).toMatchObject({ rule: { thresholdPaise: 1_000_050 } });
  });

  it("accepts a flat rate with no second rate or threshold", () => {
    expect(parseBrandRule(text("40"))).toEqual({
      ok: true,
      rule: { percent: 40, abovePercent: null, thresholdPaise: null },
    });
  });

  it("accepts 0 and 100 but not outside 0-100, decimals or text", () => {
    expect(parseBrandRule(text("0")).ok).toBe(true);
    expect(parseBrandRule(text("100")).ok).toBe(true);
    for (const bad of ["101", "-5", "12.5", "ten", "1e2"]) {
      expect(parseBrandRule(text(bad))).toEqual({ ok: false, errors: { percent: "percent" } });
    }
  });

  it("is all or nothing: a rate needs the first rate, and the second rate and threshold come together", () => {
    expect(parseBrandRule(text("", "40", "100"))).toMatchObject({ ok: false, errors: { percent: "needsPercent" } });
    expect(parseBrandRule(text("", "", "100"))).toMatchObject({ ok: false, errors: { percent: "needsPercent" } });
    expect(parseBrandRule(text("35", "40"))).toEqual({ ok: false, errors: { thresholdRupees: "needsThreshold" } });
    expect(parseBrandRule(text("35", "", "100"))).toEqual({ ok: false, errors: { abovePercent: "needsPair" } });
  });

  it("needs a threshold above 0 with at most two decimals", () => {
    for (const bad of ["0", "-1", "1.234", "abc", "99999999"]) {
      expect(parseBrandRule(text("35", "40", bad))).toEqual({ ok: false, errors: { thresholdRupees: "threshold" } });
    }
  });
});

describe("brandRuleRateAt", () => {
  const rule = { percent: 35, abovePercent: 40, thresholdPaise: 1_000_000 };
  it("uses the first rate at exactly the threshold and the second above it", () => {
    expect(brandRuleRateAt(rule, 999_999)).toBe(35);
    expect(brandRuleRateAt(rule, 1_000_000)).toBe(35);
    expect(brandRuleRateAt(rule, 1_000_001)).toBe(40);
  });
  it("uses one rate when there is no second rate", () => {
    expect(brandRuleRateAt({ percent: 40, abovePercent: null, thresholdPaise: null }, 9_999_999)).toBe(40);
  });
});

describe("brandRuleExample", () => {
  it("shows both sides of the threshold", () => {
    const rule = { percent: 35, abovePercent: 40, thresholdPaise: 1_000_000 };
    expect(brandRuleExample(rule, words)).toBe("₹10,000 -> 35%; ₹10,001 -> 40%");
  });
  it("goes up by one paisa when the threshold has paise", () => {
    const rule = { percent: 35, abovePercent: 40, thresholdPaise: 1_000_050 };
    expect(brandRuleExample(rule, words)).toBe("₹10,000.50 -> 35%; ₹10,000.51 -> 40%");
  });
  it("shows a flat rate, and nothing without a rule", () => {
    expect(brandRuleExample({ percent: 40, abovePercent: null, thresholdPaise: null }, words)).toBe("40% always");
    expect(brandRuleExample(null, words)).toBeNull();
  });
});

describe("brandRuleStepsDown", () => {
  it("warns only when the second rate is lower", () => {
    expect(brandRuleStepsDown({ percent: 40, abovePercent: 35, thresholdPaise: 100 })).toBe(true);
    expect(brandRuleStepsDown({ percent: 35, abovePercent: 40, thresholdPaise: 100 })).toBe(false);
    expect(brandRuleStepsDown({ percent: 40, abovePercent: null, thresholdPaise: null })).toBe(false);
    expect(brandRuleStepsDown(null)).toBe(false);
  });
});
