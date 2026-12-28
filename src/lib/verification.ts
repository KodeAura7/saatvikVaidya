// Professional verification rules shared by the server and the upload form:
// which documents each user type must upload, and which files are accepted.
// Labels and help text live in src/content/verification.ts.

import { categoryOf, profileKindOf, type ProfileKind } from "@/lib/categories";

/**
 * Where a professional's Step 2 review stands. `incomplete`: not submitted
 * yet (a saved draft may exist). `pending`: with the review team.
 * `info_required`: our team asked for specific corrections. `rejected` is
 * shown to members as "Declined". Only `approved` unlocks anything.
 */
export const verificationStatuses = [
  "none",
  "incomplete",
  "pending",
  "info_required",
  "approved",
  "rejected",
] as const;

export type VerificationStatusValue = (typeof verificationStatuses)[number];

/** The statuses a member may still change their profile and documents in. */
export function isEditableStatus(status: VerificationStatusValue): boolean {
  return status !== "approved";
}

/**
 * Allowed moves. A member submits (incomplete -> pending), resubmits after a
 * correction request or a decline (info_required or rejected -> pending); an
 * admin approves, declines or requests corrections from pending. Approved is
 * final here. Anything else is refused.
 */
const transitions: Record<VerificationStatusValue, readonly VerificationStatusValue[]> = {
  none: ["incomplete", "pending"],
  incomplete: ["pending"],
  pending: ["approved", "rejected", "info_required"],
  info_required: ["pending", "approved", "rejected"],
  rejected: ["pending", "approved"],
  approved: [],
};

export function canMoveStatus(
  from: VerificationStatusValue,
  to: VerificationStatusValue,
): boolean {
  return from === to || transitions[from].includes(to);
}

export const documentTypes = [
  "registration_certificate",
  "degree_certificate",
  "college_id_card",
  "aadhaar_card",
  "pan_card",
  "drug_licence",
  "gst_certificate",
  // No longer asked for; kept so files uploaded earlier still show by name.
  "clinic_registration",
  // Step 2 proofs for the categories added with the 24-category taxonomy.
  "role_proof",
  "institution_proof",
] as const;

export type DocumentType = (typeof documentTypes)[number];

export function isDocumentType(value: unknown): value is DocumentType {
  return documentTypes.includes(value as DocumentType);
}

/**
 * Required documents per Step 2 profile kind (the client's list, 31 Oct
 * 2026, extended for the 24 categories): doctors send their state board
 * registration and degree, students their college ID card, clinics,
 * hospitals and stockists their Aadhaar and PAN cards, and so on. The
 * "other" and "none" kinds need no file.
 */
const requiredByKind: Record<ProfileKind, readonly DocumentType[]> = {
  doctor: ["registration_certificate", "degree_certificate"],
  student: ["college_id_card"],
  yoga: ["registration_certificate"],
  other_healthcare: ["registration_certificate"],
  therapist: ["registration_certificate"],
  medical_rep: ["role_proof"],
  clinic_hospital: ["aadhaar_card", "pan_card"],
  college: ["institution_proof"],
  trade: ["drug_licence", "gst_certificate"],
  other: [],
  none: [],
};

/** Trade categories differ: a stockist and a manufacturer don't hold a drug licence. */
const requiredByUserType: Record<string, readonly DocumentType[]> = {
  stockist: ["aadhaar_card", "pan_card"],
  manufacturer: ["gst_certificate", "pan_card"],
};

/** Types that must also give a phone number before their review starts. */
const phoneRequiredFor: ReadonlySet<string> = new Set(["clinic", "hospital", "stockist"]);

/**
 * What a professional of this type must upload. A type added later without
 * a known profile kind (user types are data) asks for a registration
 * certificate.
 */
export function requiredDocumentsFor(userTypeKey: string): readonly DocumentType[] {
  const own = requiredByUserType[userTypeKey];
  if (own) return own;
  if (!categoryOf(userTypeKey)) return ["registration_certificate"];
  return requiredByKind[profileKindOf(userTypeKey)];
}

/** Doctors give one of their two certificates, not both. */
export function alternativeDocumentsFor(
  userTypeKey: string,
): readonly DocumentType[] | null {
  return profileKindOf(userTypeKey) === "doctor"
    ? ["registration_certificate", "degree_certificate"]
    : null;
}

/** Required documents still missing, given what is uploaded. */
export function missingDocumentsFor(
  userTypeKey: string,
  uploaded: Iterable<string>,
): DocumentType[] {
  const have = new Set(uploaded);
  const either = alternativeDocumentsFor(userTypeKey);
  if (either?.some((type) => have.has(type))) {
    return requiredDocumentsFor(userTypeKey).filter(
      (type) => !either.includes(type) && !have.has(type),
    );
  }
  return requiredDocumentsFor(userTypeKey).filter((type) => !have.has(type));
}

/** Whether this type must have a phone number on the account to be reviewed. */
export function requiresPhoneFor(userTypeKey: string): boolean {
  return phoneRequiredFor.has(userTypeKey);
}

/** Accepted files: the type is checked from the file's first bytes on the server. */
export const documentUpload = {
  maxBytes: 5 * 1024 * 1024,
  /** Content type → file extension used in storage. */
  types: {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
  },
  /** For the file input's `accept` attribute (a hint only). */
  accept: ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png",
} as const;

export type DocumentContentType = keyof typeof documentUpload.types;

export function isDocumentContentType(
  value: unknown,
): value is DocumentContentType {
  return typeof value === "string" && value in documentUpload.types;
}

/** "1.2 MB", "340 KB". */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${mb.toLocaleString("en-IN", { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("en-IN")} KB`;
}
