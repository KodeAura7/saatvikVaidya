import type { Prisma } from "@/generated/prisma/client";
import { categories } from "@/lib/categories";

/**
 * The 24 account categories of the registration spec (src/lib/categories.ts).
 * `bulkPricing`: approved Pharmacy / Medical Store Owner and Stockist /
 * Distributor accounts also get bulk price tiers (docs/CHUNKS.md, P1.3).
 * Sort order follows the spec's order, with the group and discipline kept
 * apart from the role.
 */
export const userTypeSeed = categories.map((category, index) => ({
  key: category.key,
  label: category.label,
  categoryGroup: category.group,
  discipline: category.discipline,
  roleKey: category.role,
  profileKind: category.profileKind,
  isProfessional: category.isProfessional,
  requiresVerification: category.requiresVerification,
  bulkPricing: category.bulkPricing,
  sortOrder: (index + 1) * 10,
})) satisfies Prisma.UserTypeCreateInput[];
