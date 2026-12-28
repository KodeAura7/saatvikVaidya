// The 24 "I am a..." account categories of the registration spec, in order.
// ONE table: the seed writes it to the UserType table, and sign-up groups
// the rows by `group`. A category change only moves the account to another
// row; it never grants a privilege (publishing and prices are decided by
// the row plus an approved status, see src/lib/threads.ts and
// src/server/pricing).
//
// Role and discipline are stored apart: `discipline` is the system of
// medicine (null when none applies), `role` what the member does. A yoga
// teacher shares the "Doctor / Teacher" choice; the exact designation is
// confirmed in Step 2. Labels are the spec's exact wording.

export const categoryGroups = [
  { key: "ayurveda", label: "Ayurveda" },
  { key: "yoga_naturopathy", label: "Yoga & Naturopathy" },
  { key: "unani", label: "Unani" },
  { key: "homoeopathy", label: "Homoeopathy" },
  { key: "siddha", label: "Siddha" },
  { key: "sowa_rigpa", label: "Sowa-Rigpa" },
  { key: "other_professionals", label: "Other professionals" },
  { key: "organisations", label: "Organisations" },
  { key: "trade", label: "Trade" },
  { key: "customers_others", label: "Customers and others" },
] as const;

export type CategoryGroupKey = (typeof categoryGroups)[number]["key"];

/** Which Step 2 form a category gets (src/lib/professional-profile.ts). */
export type ProfileKind =
  | "doctor"
  | "student"
  | "yoga"
  | "other_healthcare"
  | "therapist"
  | "medical_rep"
  | "clinic_hospital"
  | "college"
  | "trade"
  | "other"
  | "none";

export type CategoryRole =
  | "doctor"
  | "student"
  | "yoga_teacher"
  | "other_healthcare"
  | "therapist"
  | "medical_rep"
  | "clinic"
  | "hospital"
  | "college"
  | "pharmacy"
  | "stockist"
  | "manufacturer"
  | "customer"
  | "other";

export type CategoryDefinition = {
  key: string;
  label: string;
  group: CategoryGroupKey;
  discipline: string | null;
  role: CategoryRole;
  profileKind: ProfileKind;
  /** Professional, institutional or trade: professional prices once approved. */
  isProfessional: boolean;
  /** Step 2 is reviewed by our team before anything unlocks. */
  requiresVerification: boolean;
  /** Bulk price tiers too (Pharmacy, Stockist). */
  bulkPricing: boolean;
};

const doctor = (
  key: string,
  label: string,
  group: CategoryGroupKey,
  discipline: string,
  role: CategoryRole = "doctor",
  profileKind: ProfileKind = "doctor",
): CategoryDefinition => ({
  key,
  label,
  group,
  discipline,
  role,
  profileKind,
  isProfessional: true,
  requiresVerification: true,
  bulkPricing: false,
});

const student = (
  key: string,
  label: string,
  group: CategoryGroupKey,
  discipline: string,
): CategoryDefinition => ({
  key,
  label,
  group,
  discipline,
  role: "student",
  profileKind: "student",
  isProfessional: true,
  requiresVerification: true,
  bulkPricing: false,
});

const other = (
  key: string,
  label: string,
  group: CategoryGroupKey,
  role: CategoryRole,
  profileKind: ProfileKind,
  extra: Partial<CategoryDefinition> = {},
): CategoryDefinition => ({
  key,
  label,
  group,
  discipline: null,
  role,
  profileKind,
  isProfessional: true,
  requiresVerification: true,
  bulkPricing: false,
  ...extra,
});

/**
 * The 24 categories in the spec's order. The six keys that existed before
 * the taxonomy (customer, doctor, student, clinic, pharmacy, stockist) are
 * kept, so every existing account stays on its row with nothing to move.
 */
export const categories: readonly CategoryDefinition[] = [
  doctor("doctor", "Ayurveda Doctor", "ayurveda", "ayurveda"),
  student("student", "Ayurveda Student / Intern", "ayurveda", "ayurveda"),
  doctor("yoga_doctor", "Yoga & Naturopathy Doctor / Teacher", "yoga_naturopathy", "yoga_naturopathy", "yoga_teacher", "yoga"),
  student("yoga_student", "Yoga & Naturopathy Student / Intern", "yoga_naturopathy", "yoga_naturopathy"),
  doctor("unani_doctor", "Unani Doctor", "unani", "unani"),
  student("unani_student", "Unani Student / Intern", "unani", "unani"),
  doctor("homoeopathy_doctor", "Homoeopathy Doctor", "homoeopathy", "homoeopathy"),
  student("homoeopathy_student", "Homoeopathy Student / Intern", "homoeopathy", "homoeopathy"),
  doctor("siddha_doctor", "Siddha Doctor", "siddha", "siddha"),
  student("siddha_student", "Siddha Student / Intern", "siddha", "siddha"),
  doctor("sowa_rigpa_doctor", "Sowa-Rigpa Doctor", "sowa_rigpa", "sowa_rigpa"),
  student("sowa_rigpa_student", "Sowa-Rigpa Student / Intern", "sowa_rigpa", "sowa_rigpa"),
  doctor("allopathic_doctor", "Allopathic Doctor", "other_professionals", "allopathy"),
  other("other_healthcare", "Other Healthcare Professional", "other_professionals", "other_healthcare", "other_healthcare"),
  other("therapist", "Therapist / Nursing Professional", "other_professionals", "therapist", "therapist"),
  other("medical_rep", "Medical Representative", "other_professionals", "medical_rep", "medical_rep"),
  other("clinic", "Clinic / Panchakarma Centre", "organisations", "clinic", "clinic_hospital"),
  other("hospital", "Hospital / Healthcare Centre", "organisations", "hospital", "clinic_hospital"),
  other("college", "College / University / Institute", "organisations", "college", "college"),
  other("pharmacy", "Pharmacy / Medical Store Owner", "trade", "pharmacy", "trade", { bulkPricing: true }),
  other("stockist", "Stockist / Distributor", "trade", "stockist", "trade", { bulkPricing: true }),
  other("manufacturer", "Manufacturer / Brand Owner", "trade", "manufacturer", "trade"),
  other("customer", "Individual Customer", "customers_others", "customer", "none", {
    isProfessional: false,
    requiresVerification: false,
  }),
  // "Other": a role description for review; no extra access by default, so
  // no professional prices and no publishing.
  other("other", "Other", "customers_others", "other", "other", { isProfessional: false }),
];

const byKey = new Map(categories.map((category) => [category.key, category]));

export function categoryOf(key: string): CategoryDefinition | undefined {
  return byKey.get(key);
}

/** The Step 2 form for a category key; "none" for unknown keys (admin-made types). */
export function profileKindOf(key: string): ProfileKind {
  return byKey.get(key)?.profileKind ?? "none";
}

/** Whether this category gets a Step 2 professional profile. */
export function hasProfessionalProfile(key: string): boolean {
  return profileKindOf(key) !== "none";
}

/**
 * Whether the 1,000-coin Step 2 offer is shown to this category. Individual
 * Customers have no Step 2, so they don't qualify and never see the offer.
 */
export function isCoinOfferCategory(key: string): boolean {
  return hasProfessionalProfile(key);
}

const disciplineWords: Readonly<Record<string, string>> = {
  ayurveda: "Ayurveda",
  yoga_naturopathy: "Yoga & Naturopathy",
  unani: "Unani",
  homoeopathy: "Homoeopathy",
  siddha: "Siddha",
  sowa_rigpa: "Sowa-Rigpa",
  allopathy: "Allopathic",
};

// Short names for the categories that have no system of medicine.
const shortLabels: Readonly<Record<string, string>> = {
  other_healthcare: "Healthcare Professional",
  therapist: "Therapist / Nursing Professional",
  medical_rep: "Medical Representative",
  clinic: "Clinic / Panchakarma Centre",
  hospital: "Hospital / Healthcare Centre",
  college: "College / Institute",
  pharmacy: "Pharmacy",
  stockist: "Stockist / Distributor",
  manufacturer: "Manufacturer / Brand Owner",
};

/**
 * The readable name shown beside a member's name on posts and comments:
 * "Ayurveda Doctor", "Ayurveda Student", "Yoga Teacher", "Allopathic Doctor",
 * "Clinic / Panchakarma Centre". Null for Individual Customers, "Other" and
 * unknown keys (they claim nothing, so there is nothing to show).
 */
export function identityLabelOf(key: string): string | null {
  const category = byKey.get(key);
  if (!category) return null;
  const system = category.discipline ? disciplineWords[category.discipline] : undefined;
  if (category.role === "yoga_teacher") return "Yoga Teacher";
  if (category.role === "doctor" && system) return `${system} Doctor`;
  if (category.role === "student" && system) return `${system} Student`;
  return shortLabels[category.role] ?? null;
}
