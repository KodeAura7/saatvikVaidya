// The Step 2 professional profile forms (docs/SPEC_REGISTRATION_DR_TALK.md,
// "Show only the fields that apply"). ONE field table per profile kind drives
// the form, the draft save, the submit check and the admin review, so they
// can't drift apart. Labels and help text are in src/content/profile.ts.
//
// Core fields are typed columns on ProfessionalProfile (what reviewers
// check); every other field is optional background kept in `details` JSON.
// Details already given at sign-up (name, mobile, email, category) are
// reused, never asked again.

import type { ProfileKind } from "@/lib/categories";
import { indianStateCodes } from "@/lib/india";
import { isSixDigitPin } from "@/lib/pin-address";

/** Fields that are typed columns on ProfessionalProfile. */
export const coreFieldKeys = [
  "qualification",
  "registrationBody",
  "registrationNumber",
  "organisation",
  "designation",
  "field",
  "contactName",
] as const;

export type CoreFieldKey = (typeof coreFieldKeys)[number];

export function isCoreField(key: string): key is CoreFieldKey {
  return (coreFieldKeys as readonly string[]).includes(key);
}

export type FieldType = "text" | "textarea" | "number" | "select" | "email";

export type FieldSpec = {
  key: string;
  type: FieldType;
  /** Needed before the profile can be submitted (drafts may leave it empty). */
  required: boolean;
  /** Longest value kept; a number's digit count for "number". */
  max: number;
  /** Choices for "select" (shown as written, stored as written). */
  options?: readonly string[];
  /** Part of the shared address block (PIN lookup), shown together. */
  group?: "address";
};

const text = (key: string, required = false, max = 160): FieldSpec => ({
  key,
  type: "text",
  required,
  max,
});
const area = (key: string, required = false): FieldSpec => ({
  key,
  type: "textarea",
  required,
  max: 1000,
});
const num = (key: string, required = false): FieldSpec => ({
  key,
  type: "number",
  required,
  max: 4,
});
const pick = (
  key: string,
  options: readonly string[],
  required = false,
): FieldSpec => ({ key, type: "select", required, max: 80, options });

/** The form keys of the address block's location fields. */
export const addressGroupKeys = {
  pincode: "addressPin",
  locality: "addressLocality",
  city: "addressCity",
  district: "addressDistrict",
  state: "addressState",
} as const;

/**
 * The shared address block (PIN Code, locality, city, district, state and the
 * complete address, which is stored under `completeKey`). All optional.
 */
const addressGroup = (completeKey: string): FieldSpec[] => [
  { ...text(addressGroupKeys.pincode, false, 6), group: "address" },
  { ...text(addressGroupKeys.locality, false, 120), group: "address" },
  { ...text(addressGroupKeys.city, false, 100), group: "address" },
  { ...text(addressGroupKeys.district, false, 100), group: "address" },
  { ...pick(addressGroupKeys.state, indianStateCodes), group: "address" },
  { key: completeKey, type: "textarea", required: false, max: 300, group: "address" },
];

/** The key of a kind's Complete Address field, or undefined if it has no address block. */
export function completeAddressKey(kind: ProfileKind): string | undefined {
  return profileFieldsFor(kind).find((field) => field.group === "address" && field.type === "textarea")?.key;
}

export const practiceTypes = [
  "Clinical practice",
  "Hospital",
  "Teaching",
  "Research",
  "Other",
] as const;

export const studyStatuses = [
  "1st year",
  "2nd year",
  "3rd year",
  "Final year",
  "Intern",
] as const;

export const yogaDesignations = [
  "Yoga teacher",
  "Yoga therapist",
  "Naturopathy doctor",
  "Other",
] as const;

export const centreTypes = [
  "Clinic",
  "Panchakarma centre",
  "Hospital",
  "Wellness or healthcare centre",
  "Other",
] as const;

/** The form for each kind, in display order. "none" has no form. */
export const profileForms: Readonly<Record<Exclude<ProfileKind, "none">, readonly FieldSpec[]>> = {
  doctor: [
    text("qualification", true),
    text("registrationBody", true),
    text("registrationNumber", true, 80),
    text("speciality"),
    text("college"),
    num("graduationYear"),
    num("experienceYears"),
    text("clinic", false, 191),
    pick("practiceType", practiceTypes),
  ],
  student: [
    text("qualification", true),
    text("organisation", true, 191),
    pick("designation", studyStatuses, true),
    num("expectedGraduationYear"),
    area("interests"),
  ],
  yoga: [
    pick("designation", yogaDesignations, true),
    text("field", true),
    text("registrationNumber", false, 80),
    num("experienceYears"),
    text("centre", false, 191),
  ],
  other_healthcare: [
    text("designation", true),
    text("field", true),
    text("registrationNumber", false, 80),
    num("experienceYears"),
    text("workplace", false, 191),
  ],
  therapist: [
    text("designation", true),
    text("field", true),
    text("registrationNumber", false, 80),
    num("experienceYears"),
    text("workplace", false, 191),
  ],
  medical_rep: [
    text("organisation", true, 191),
    text("designation"),
    text("territory"),
    text("productCategories", false, 300),
  ],
  clinic_hospital: [
    text("organisation", true, 191),
    text("contactName", true, 120),
    text("field", true),
    pick("centreType", centreTypes),
    num("doctorsCount"),
    num("bedsCount"),
    text("gstNumber", false, 20),
    ...addressGroup("address"),
  ],
  college: [
    text("organisation", true, 191),
    text("contactName", true, 120),
    text("designation", true),
    { key: "officialEmail", type: "email", required: true, max: 191 },
    text("field", true),
    text("coursesOffered", false, 300),
    ...addressGroup("campusAddress"),
  ],
  trade: [
    text("organisation", true, 191),
    text("contactName", true, 120),
    text("productCategories", false, 300),
    text("brandsHandled", false, 300),
    text("gstNumber", false, 20),
    text("licenceNumber", false, 80),
    ...addressGroup("address"),
  ],
  other: [area("designation", true), area("relevantDetails")],
};

export type ProfileFormKind = keyof typeof profileForms;

/** The fields of a kind's form, or an empty list for "none". */
export function profileFieldsFor(kind: ProfileKind): readonly FieldSpec[] {
  return kind === "none" ? [] : profileForms[kind];
}

export type ProfileValues = Record<string, string>;

/** Number fields that hold a calendar year. */
const calendarYearFields: ReadonlySet<string> = new Set([
  "graduationYear",
  "expectedGraduationYear",
]);

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Cleans what was sent for a form: only the kind's own fields, trimmed,
 * cut to their length; a select keeps only one of its options; digits only
 * for a number. Never throws, so a draft can always be saved.
 */
export function cleanProfileValues(
  kind: ProfileKind,
  raw: Record<string, unknown>,
): ProfileValues {
  const out: ProfileValues = {};
  for (const field of profileFieldsFor(kind)) {
    const value = raw[field.key];
    if (typeof value !== "string") continue;
    let clean = value.trim().slice(0, field.type === "number" ? 4 : field.max);
    if (field.type === "number") clean = clean.replace(/\D/g, "");
    if (field.type === "select" && !field.options?.includes(clean)) clean = "";
    if (clean) out[field.key] = clean;
  }
  return out;
}

/** The form keys that are wrong or missing for a submit, or an empty list. */
export function incompleteFields(
  kind: ProfileKind,
  values: ProfileValues,
): string[] {
  const bad: string[] = [];
  for (const field of profileFieldsFor(kind)) {
    const value = values[field.key];
    if (!value) {
      if (field.required) bad.push(field.key);
      continue;
    }
    if (field.type === "email" && !emailPattern.test(value)) bad.push(field.key);
    if (field.key === addressGroupKeys.pincode && !isSixDigitPin(value)) bad.push(field.key);
    if (field.type === "number" && calendarYearFields.has(field.key)) {
      const year = Number(value);
      if (year < 1950 || year > 2100) bad.push(field.key);
    }
  }
  return bad;
}
