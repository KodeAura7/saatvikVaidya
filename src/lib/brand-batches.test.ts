import { describe, expect, it } from "vitest";
import { brandTermsOf, tiersFromBatchSteps } from "./brand";

const product = {
  brandEligible: true,
  brandMinQty: 30,
  brandUnitPricePaise: 12_000,
  brandUnitLabel: "bottles",
};
const steps = [
  { minQuantity: 100, percent: 2 },
  { minQuantity: 250, percent: 4 },
];

describe("batch savings for every Build Your Brand product", () => {
  it("turns percent steps into prices off the product's price", () => {
    expect(tiersFromBatchSteps(12_000, steps)).toEqual([
      { minQuantity: 100, pricePaise: 11_760 },
      { minQuantity: 250, pricePaise: 11_520 },
    ]);
  });

  it("gives a product with no batch prices of its own the admin's steps", () => {
    const terms = brandTermsOf(product, steps);
    expect(terms?.tiers.map((t) => [t.minQty, t.unitPricePaise])).toEqual([
      [100, 11_760],
      [250, 11_520],
    ]);
  });

  it("keeps a product's own batch prices over the steps", () => {
    const terms = brandTermsOf({ ...product, brandTiers: [{ minQuantity: 60, pricePaise: 11_000 }] }, steps);
    expect(terms?.tiers).toEqual([{ minQty: 60, unitPricePaise: 11_000 }]);
  });

  it("drops steps at or below the product's minimum", () => {
    const terms = brandTermsOf({ ...product, brandMinQty: 100 }, steps);
    expect(terms?.tiers.map((t) => t.minQty)).toEqual([250]);
  });
});
