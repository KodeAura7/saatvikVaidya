// The one place that decides which price someone pays (docs/CHUNKS.md,
// P1.3). Every page that shows a price and, from P1.4, every cart and
// checkout total goes through priceFor(); nothing else reads a product's
// professional price or bulk tiers.
//
// - Signed out, customers and professionals not yet approved: MRP.
// - Approved professional, institutional and trade accounts (any of the 24
//   categories except Individual Customer and Other): professional price.
// - Approved professionals whose type has bulkPricing (Pharmacy / Store,
//   Stockist / Distributor): professional price plus bulk tiers.
//
// Pure functions with no database access, so the rules are easy to test.

import type { VerificationStatusValue } from "@/lib/verification";

/** Which of a product's prices apply to someone. */
export type PricingViewer = {
  kind: "guest" | "customer" | "unverifiedProfessional" | "professional";
  /** Professional prices apply. */
  professional: boolean;
  /** Bulk tiers apply too. */
  bulk: boolean;
};


/** What decides the viewer: their role, verification and user type. */
export type PricingUser = {
  verificationStatus: VerificationStatusValue;
  userType: {
    isProfessional: boolean;
    requiresVerification: boolean;
    bulkPricing: boolean;
  };
};

export const guestViewer: PricingViewer = {
  kind: "guest",
  professional: false,
  bulk: false,
};

/**
 * The viewer for a signed-in user, or a guest for null. A professional type
 * that needs verification gets professional prices only once approved; until
 * then the account is priced like a customer (docs/PLAN.md).
 */
export function pricingViewerFor(user: PricingUser | null): PricingViewer {
  if (!user) return guestViewer;
  const { userType } = user;
  if (!userType.isProfessional) {
    return { kind: "customer", professional: false, bulk: false };
  }
  if (userType.requiresVerification && user.verificationStatus !== "approved") {
    return { kind: "unverifiedProfessional", professional: false, bulk: false };
  }
  return { kind: "professional", professional: true, bulk: userType.bulkPricing };
}

/**
 * Adds what an APPROVED additional role of the account unlocks (A9): a
 * professional, institutional or trade role gives professional prices (and
 * bulk tiers when that category has them) even when the primary category is
 * a customer or still pending. Never lowers what the primary already gives.
 */
export function withRoleBenefits(
  base: PricingViewer,
  roles: { professional: boolean; bulk: boolean },
): PricingViewer {
  if (!roles.professional) return base;
  if (base.professional) return roles.bulk && !base.bulk ? { ...base, bulk: true } : base;
  return { kind: "professional", professional: true, bulk: roles.bulk };
}

export type BulkTier = { minQuantity: number; pricePaise: number };

/**
 * A brand's professional price rule (Top Brands): percent off MRP for
 * approved professional and trade accounts, replacing the product's own
 * professional price. `percent` applies while the cart MRP of rule brands is
 * at most `thresholdPaise` (inclusive), `abovePercent` once it is over.
 */
export type BrandRule = {
  percent: number;
  abovePercent: number;
  thresholdPaise: number;
};

/** The Brand columns that hold the rule. */
export type BrandRuleColumns = {
  proDiscountPercent: number | null;
  proDiscountAbovePercent: number | null;
  proDiscountThresholdPaise: number | null;
};

/** The rule stored on a brand, or null when it has none. */
export function brandRuleOf(brand: BrandRuleColumns | null | undefined): BrandRule | null {
  if (!brand || brand.proDiscountPercent === null) return null;
  const percent = clampPercent(brand.proDiscountPercent);
  return {
    percent,
    abovePercent: clampPercent(brand.proDiscountAbovePercent ?? percent),
    thresholdPaise: brand.proDiscountThresholdPaise ?? Number.MAX_SAFE_INTEGER,
  };
}

function clampPercent(percent: number): number {
  return Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
}

/** The percent a rule takes off at this cart MRP (sum of MRP × quantity, before discounts). */
export function brandRuleRate(rule: BrandRule, cartMrpPaise: number): number {
  return cartMrpPaise > rule.thresholdPaise ? rule.abovePercent : rule.percent;
}

/** The cart MRP the brand rules look at: MRP × quantity of the lines that have a rule. */
export function cartBrandMrpPaise(
  lines: readonly { mrpPaise: number; quantity: number; brandRule?: BrandRule | null }[],
): number {
  let total = 0;
  for (const line of lines) if (line.brandRule) total += line.mrpPaise * line.quantity;
  return total;
}

/** The price fields priceFor() needs; all amounts in paise. */
export type PriceableProduct = {
  mrpPaise: number;
  professionalPricePaise: number;
  bulkTiers: readonly BulkTier[];
  /** The brand's professional price rule; replaces professionalPricePaise. */
  brandRule?: BrandRule | null;
};

export type PriceTier = "mrp" | "professional" | "bulk";

export type ViewerPrice = {
  /** What one unit costs this viewer at this quantity, in paise. */
  unitPaise: number;
  /** unitPaise × quantity. */
  totalPaise: number;
  mrpPaise: number;
  /** Which price applied. */
  tier: PriceTier;
  /** How much less than MRP one unit is (0 at MRP). */
  savingPaise: number;
  /** The site-wide discount taken off the price above (0: none). */
  discountPercent: number;
  /**
   * Bulk tiers this viewer can use, by quantity ascending. Empty unless the
   * viewer gets bulk prices, so pages can't show them to anyone else.
   */
  bulkTiers: BulkTier[];
};

/**
 * The price `viewer` pays for `quantity` units of `product`. Never more than
 * MRP, whatever the stored prices say; a bulk tier only counts when it's
 * cheaper than the professional price.
 */
export function priceFor(
  product: PriceableProduct,
  viewer: PricingViewer,
  quantity = 1,
  /** Site-wide discount (setting "pricing.discount"), taken off every price. */
  discountPercent = 0,
  /**
   * Cart MRP for the brand rule (see cartBrandMrpPaise). Omitted: this
   * product alone, which is the base rate shown on product pages.
   */
  cartMrpPaise?: number,
): ViewerPrice {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError(`Quantity must be a whole number from 1: ${quantity}`);
  }
  const mrpPaise = product.mrpPaise;
  let unitPaise = mrpPaise;
  let tier: PriceTier = "mrp";
  let bulkTiers: BulkTier[] = [];

  if (viewer.professional) {
    const professional = product.brandRule
      ? Math.min(
          discounted(mrpPaise, brandRuleRate(product.brandRule, cartMrpPaise ?? mrpPaise * quantity)),
          mrpPaise,
        )
      : Math.min(product.professionalPricePaise, mrpPaise);
    unitPaise = professional;
    tier = professional < mrpPaise ? "professional" : "mrp";

    if (viewer.bulk) {
      bulkTiers = product.bulkTiers
        .filter((t) => t.minQuantity > 1 && t.pricePaise < professional)
        .map((t) => ({ minQuantity: t.minQuantity, pricePaise: t.pricePaise }))
        .sort((a, b) => a.minQuantity - b.minQuantity);
      for (const t of bulkTiers) {
        if (quantity >= t.minQuantity && t.pricePaise < unitPaise) {
          unitPaise = t.pricePaise;
          tier = "bulk";
        }
      }
    }
  }

  const off = Number.isFinite(discountPercent) ? Math.min(100, Math.max(0, discountPercent)) : 0;
  if (off > 0) {
    unitPaise = discounted(unitPaise, off);
    bulkTiers = bulkTiers.map((t) => ({ ...t, pricePaise: discounted(t.pricePaise, off) }));
  }

  return {
    unitPaise,
    totalPaise: unitPaise * quantity,
    mrpPaise,
    tier,
    savingPaise: mrpPaise - unitPaise,
    discountPercent: off,
    bulkTiers,
  };
}

/** `paise` less `percent` per cent, rounded to the nearest paisa. */
export function discounted(paise: number, percent: number): number {
  return Math.round((paise * (100 - percent)) / 100);
}

/**
 * The product column that orders products by this viewer's base price
 * (quantity 1), for "price: low to high". Matches priceFor() because the
 * admin form keeps the professional price at or below MRP.
 */
export function basePriceColumn(
  viewer: PricingViewer,
): "mrpPaise" | "professionalPricePaise" {
  return viewer.professional ? "professionalPricePaise" : "mrpPaise";
}
