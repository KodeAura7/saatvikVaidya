// Scratch & Win: one question a day, drawn from a quiz the player has
// finished. Right on the 1st try pays 100 coins, the 2nd 50, the 3rd 10.

export const SCRATCH_TRIES = 3;
export const SCRATCH_REWARDS = [100, 50, 10] as const;

/** Coins for a correct answer given how many wrong tries came before it. */
export function scratchReward(wrongBefore: number): number {
  return SCRATCH_REWARDS[wrongBefore] ?? 0;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** The India-time calendar day of an instant, "YYYY-MM-DD". Cards refresh at midnight IST. */
export function istDay(now: Date): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** The two daily activities; each gives one card a day. */
export type DailyKind = "scratch" | "spin";
export const DAILY_KINDS = ["scratch", "spin"] as const;

/** Segments on the Spin & Win wheel. */
export const WHEEL_SEGMENTS = 6;
