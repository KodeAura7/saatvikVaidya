import "server-only";
import { cleanInterests, type InterestKey } from "@/lib/interests";
import { awardProfileReward } from "@/server/coins/ledger";
import { db } from "@/server/db";

// A member's Step 3 interests (optional, editable under My Profile). Always
// scoped to the signed-in user's id, which the caller takes from the session.

/** The member's saved interests, in the site's order. */
export async function listInterests(userId: string): Promise<InterestKey[]> {
  const rows = await db.userInterest.findMany({ where: { userId }, select: { interest: true } });
  return cleanInterests(rows.map((row) => row.interest));
}

/**
 * Replaces the member's interests with `input` (unknown values are dropped;
 * an empty list clears them). The profile reward for adding interests
 * (`coins.rules.interestsReward`) is credited once per member, the first time
 * they save at least one; saving again, or skipping, never pays twice.
 * Returns the coins credited by this save.
 */
export async function saveInterests(userId: string, input: readonly unknown[]): Promise<number> {
  const keys = cleanInterests(input);
  await db.$transaction([
    db.userInterest.deleteMany({ where: { userId, interest: { notIn: keys } } }),
    db.userInterest.createMany({
      data: keys.map((interest) => ({ userId, interest })),
      skipDuplicates: true,
    }),
  ]);
  return keys.length > 0 ? awardProfileReward(userId, "interests") : 0;
}
