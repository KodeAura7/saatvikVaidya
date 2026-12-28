// Several roles on one account (A9). The primary category stays on the
// account; a member may add more roles (a Stockist who also practises as an
// Ayurveda Doctor). Each role is reviewed on its own and only an APPROVED
// role unlocks its own benefits. These pure rules are shared by the server
// (which always reads the roles fresh from the database) and the pages.

import { categories, categoryOf, type CategoryDefinition } from "@/lib/categories";
import {
  getThreadCapabilities,
  restrictedAccessRoles,
  type ThreadCapabilities,
} from "@/lib/threads";

/** What the rules need to know about one role of an account. */
export type RoleFacts = {
  /** The category key (UserType.key). */
  userTypeKey: string;
  status: string;
};

/** The categories a member may add as another role: those with a Step 2 review. */
export function addableCategories(held: readonly string[]): CategoryDefinition[] {
  const have = new Set(held);
  return categories.filter(
    (category) =>
      category.requiresVerification && category.profileKind !== "none" && !have.has(category.key),
  );
}

/**
 * Dr. Talk capabilities of the ACTIVE role. A distributor whose doctor role
 * is still pending cannot publish; once the doctor role is approved and
 * active, the composer opens under that role only.
 */
export function capabilitiesOfActiveRole(active: RoleFacts | null): ThreadCapabilities {
  return getThreadCapabilities(
    active && { userTypeKey: active.userTypeKey, verificationStatus: active.status },
  );
}

/**
 * Restricted clinical cases open for an approved role in a professional
 * category, whichever role is active (and for staff).
 */
export function canOpenRestrictedWithRoles(roles: readonly RoleFacts[], isStaff = false): boolean {
  if (isStaff) return true;
  return roles.some((role) => {
    if (role.status !== "approved") return false;
    const kind = categoryOf(role.userTypeKey)?.role;
    return kind !== undefined && restrictedAccessRoles.includes(kind);
  });
}

/**
 * Professional prices come from an approved trade, professional or
 * institutional role (any role of the account, not only the active one).
 * Bulk tiers likewise from an approved role that has them.
 */
export function pricingFromRoles(roles: readonly RoleFacts[]): { professional: boolean; bulk: boolean } {
  let professional = false;
  let bulk = false;
  for (const role of roles) {
    if (role.status !== "approved") continue;
    const category = categoryOf(role.userTypeKey);
    if (!category?.isProfessional) continue;
    professional = true;
    if (category.bulkPricing) bulk = true;
  }
  return { professional, bulk };
}
