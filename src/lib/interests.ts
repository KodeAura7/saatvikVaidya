// The 14 website interests offered in Step 3 (docs/SPEC_REGISTRATION_DR_TALK.md,
// "Step 3. Optional interests"). Keys are stored; the wording is in
// src/content/interests.ts.

export const interestKeys = [
  "courses",
  "live_sessions_cme",
  "clinical_discussions_research",
  "books",
  "building_a_brand",
  "buying_medicines",
  "growing_a_practice",
  "clinic_hospital_management",
  "panchakarma_therapies",
  "distribution",
  "opening_a_centre",
  "teaching_collaboration",
  "quizzes_rewards",
  "personal_wellness",
] as const;

export type InterestKey = (typeof interestKeys)[number];

const known: ReadonlySet<string> = new Set(interestKeys);

export const isInterestKey = (value: unknown): value is InterestKey =>
  typeof value === "string" && known.has(value);

/**
 * The valid, distinct interests from what a form sent, in the site's order.
 * Unknown values are dropped (never stored).
 */
export function cleanInterests(input: readonly unknown[]): InterestKey[] {
  const picked = new Set(input.filter(isInterestKey));
  return interestKeys.filter((key) => picked.has(key));
}
