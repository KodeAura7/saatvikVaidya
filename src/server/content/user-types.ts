import "server-only";
import { db } from "@/server/db";
import { cachedRead, contentTags } from "./cache";

/** A user type as the sign-up form needs it (JSON-safe for the cache). */
export type SignUpUserType = {
  id: number;
  key: string;
  label: string;
  /** Group key for the first step of the picker (src/lib/categories.ts). */
  group: string;
  requiresVerification: boolean;
};

/**
 * Active user types for the "I am a" choice, straight from the database, in
 * the spec's order (`sortOrder`, then id, so the order is stable).
 */
export async function readSignUpUserTypes(): Promise<SignUpUserType[]> {
  const types = await db.userType.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      key: true,
      label: true,
      categoryGroup: true,
      requiresVerification: true,
    },
  });
  return types.map(({ categoryGroup, ...type }) => ({
    ...type,
    group: categoryGroup,
  }));
}

const cachedSignUpUserTypes = cachedRead(
  readSignUpUserTypes,
  "user-types:sign-up",
  contentTags.userTypes,
);

/**
 * The cached list for the site shell. If the database can't be reached it
 * logs and returns an empty list; the register step then says sign-up isn't
 * available, and the rest of the site still renders.
 */
export async function getSignUpUserTypes(): Promise<SignUpUserType[]> {
  try {
    return await cachedSignUpUserTypes();
  } catch (error) {
    console.error("getSignUpUserTypes: user types unavailable.", error);
    return [];
  }
}
