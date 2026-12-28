import "server-only";
import { verification as copy } from "@/content/verification";
import type { Prisma } from "@/generated/prisma/client";
import { isCoinOfferCategory, profileKindOf, type ProfileKind } from "@/lib/categories";
import {
  cleanProfileValues,
  incompleteFields,
  isCoreField,
  profileFieldsFor,
  type CoreFieldKey,
  type ProfileValues,
} from "@/lib/professional-profile";
import {
  missingDocumentsFor,
  requiresPhoneFor,
  type VerificationStatusValue,
} from "@/lib/verification";
import { awardProfileReward } from "@/server/coins/ledger";
import { getSetting } from "@/server/content/settings";
import { db } from "@/server/db";
import { syncPrimaryRole } from "@/server/roles/mirror";
import { notifyAdminsOfUpload, sendDocumentReceived } from "@/server/notify/verification";
import { fieldList, isSubmissionComplete } from "./documents";

// The Step 2 professional profile (docs/SPEC_REGISTRATION_DR_TALK.md): a
// saved draft the member can resume from /account, then one submission that
// sends the application to our team. Callers check the session first and pass
// the signed-in user's id.
//
// The 1,000 Saatvik Coins are awarded when the profile is SUBMITTED (not on
// approval), once per account: the coin ledger's unique key
// (user, "earn_profile", "details") makes a resubmission, an edit or a second
// role write nothing. Individual Customers have no Step 2, so never qualify.

export type ProfileView = {
  kind: ProfileKind;
  /** The saved values by form key (core columns and details together). */
  values: ProfileValues;
  /** Not submitted yet (a draft). */
  draft: boolean;
  submittedAt: Date | null;
  updatedAt: Date | null;
};

type ProfileRow = {
  qualification: string | null;
  registrationBody: string | null;
  registrationNumber: string | null;
  organisation: string | null;
  designation: string | null;
  field: string | null;
  contactName: string | null;
  details: Prisma.JsonValue | null;
};

/** The form values stored in a profile row (core columns plus details). */
export function valuesOf(kind: ProfileKind, row: ProfileRow): ProfileValues {
  const details =
    row.details && typeof row.details === "object" && !Array.isArray(row.details)
      ? (row.details as Record<string, unknown>)
      : {};
  const values: ProfileValues = {};
  for (const field of profileFieldsFor(kind)) {
    const stored = isCoreField(field.key) ? row[field.key as CoreFieldKey] : details[field.key];
    if (typeof stored === "string" && stored) values[field.key] = stored;
  }
  return values;
}

/** Splits cleaned values into the typed columns and the details JSON. */
function splitValues(values: ProfileValues) {
  const core: Partial<Record<CoreFieldKey, string | null>> = {};
  const details: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (isCoreField(key)) core[key] = value;
    else details[key] = value;
  }
  return { core, details };
}

/** The member's saved profile (null values when none was started). */
export async function readProfile(userId: string): Promise<ProfileView | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      userType: { select: { key: true } },
      professionalProfile: true,
    },
  });
  if (!user) return null;
  const kind = profileKindOf(user.userType.key);
  if (kind === "none") return null;
  const row = user.professionalProfile;
  return {
    kind,
    values: row ? valuesOf(kind, row) : {},
    draft: row?.draft ?? true,
    submittedAt: row?.submittedAt ?? null,
    updatedAt: row?.updatedAt ?? null,
  };
}

export type SaveResult =
  | { ok: true; values: ProfileValues }
  | { ok: false; error: "noProfile" | "locked" };

/**
 * Saves the member's progress. Anything may be left empty: only the form's
 * own fields are kept, trimmed and cut to their length. Allowed while the
 * application is not approved (incomplete, with the team, corrections asked,
 * or declined).
 */
export async function saveProfileDraft(
  userId: string,
  raw: Record<string, unknown>,
): Promise<SaveResult> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      verificationStatus: true,
      userType: { select: { key: true, requiresVerification: true } },
    },
  });
  const kind = user ? profileKindOf(user.userType.key) : "none";
  if (!user || kind === "none" || !user.userType.requiresVerification) {
    return { ok: false, error: "noProfile" };
  }
  if (user.verificationStatus === "approved") return { ok: false, error: "locked" };

  const values = cleanProfileValues(kind, raw);
  const { core, details } = splitValues(values);
  const columns = {
    qualification: core.qualification ?? null,
    registrationBody: core.registrationBody ?? null,
    registrationNumber: core.registrationNumber ?? null,
    organisation: core.organisation ?? null,
    designation: core.designation ?? null,
    field: core.field ?? null,
    contactName: core.contactName ?? null,
    // An emptied optional section is cleared, not left behind.
    details,
  };
  await db.professionalProfile.upsert({
    where: { userId },
    create: { userId, profileKind: kind, ...columns },
    update: { profileKind: kind, ...columns },
  });
  // A first save means the application is under way.
  await db.user.updateMany({
    where: { id: userId, verificationStatus: "none" },
    data: { verificationStatus: "incomplete" },
  });
  await syncPrimaryRole(userId);
  return { ok: true, values };
}

export type SubmitError =
  | "noProfile"
  | "locked"
  | "alreadySubmitted"
  | "incomplete";

export type SubmitResult =
  | { ok: true; coins: number; resubmitted: boolean }
  | {
      ok: false;
      error: SubmitError;
      /** Form keys still missing or wrong. */
      fields?: string[];
      /** Documents still to upload. */
      documents?: string[];
      /** A phone number is still needed. */
      phone?: boolean;
    };

/**
 * Sends the Step 2 profile for review (also "Resubmit" after corrections, and
 * submitting again after a decline). Needs every required field, every
 * required document and, for some categories, a phone number. The status
 * becomes pending with a new submitted date; unaffected fields stay as they
 * were. Awards the 1,000 coins once per account, when eligible.
 */
export async function submitProfile(userId: string): Promise<SubmitResult> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phoneNumber: true,
      contactPhone: true,
      verificationStatus: true,
      userType: { select: { key: true, label: true, requiresVerification: true } },
      professionalProfile: true,
      documents: { select: { documentType: true } },
    },
  });
  const key = user?.userType.key ?? "";
  const kind = profileKindOf(key);
  if (!user || kind === "none" || !user.userType.requiresVerification) {
    return { ok: false, error: "noProfile" };
  }
  if (user.verificationStatus === "approved") return { ok: false, error: "locked" };
  if (user.verificationStatus === "pending" && user.professionalProfile && !user.professionalProfile.draft) {
    return { ok: false, error: "alreadySubmitted" };
  }

  const values = user.professionalProfile ? valuesOf(kind, user.professionalProfile) : {};
  const fields = incompleteFields(kind, values);
  const uploaded = user.documents.map((doc) => doc.documentType);
  const documentsReady = isSubmissionComplete(key, uploaded, user);
  if (fields.length > 0 || !documentsReady) {
    return {
      ok: false,
      error: "incomplete",
      fields,
      documents: missingDocumentsFor(key, uploaded),
      phone: requiresPhoneFor(key) && !user.phoneNumber && !user.contactPhone,
    };
  }

  const now = new Date();
  const moved = await db.$transaction(async (tx) => {
    // Lock the user row, so an admin decision can't land in between.
    const [row] = await tx.$queryRaw<{ verificationStatus: VerificationStatusValue }[]>`
      SELECT verificationStatus FROM \`User\` WHERE id = ${user.id} FOR UPDATE`;
    if (!row || row.verificationStatus === "approved") return null;
    if (row.verificationStatus === "pending" && !user.professionalProfile?.draft) return null;
    await tx.user.update({
      where: { id: user.id },
      data: { verificationStatus: "pending", verificationSubmittedAt: now },
    });
    await tx.professionalProfile.update({
      where: { userId: user.id },
      data: {
        draft: false,
        submittedAt: user.professionalProfile?.submittedAt ?? now,
      },
    });
    await syncPrimaryRole(user.id, tx);
    return { previous: row.verificationStatus };
  });
  if (!moved) return { ok: false, error: "locked" };

  const coins = await awardSubmitReward(user.id, key);
  try {
    const label = copy.profileLabel;
    await sendDocumentReceived(user, label, true);
    await notifyAdminsOfUpload({ ...user, userTypeLabel: user.userType.label }, label, true);
  } catch (error) {
    console.error("[verification] couldn't send a notification", error);
  }
  return {
    ok: true,
    coins,
    resubmitted: moved.previous === "info_required" || moved.previous === "rejected",
  };
}

/**
 * The once-per-account submit reward. Goes through the coin ledger's unique
 * key, so a repeat (resubmission, a retry, a second role) credits nothing.
 * A failure is logged and retried by the next submit; it never undoes the
 * submission.
 */
export async function awardSubmitReward(userId: string, userTypeKey: string): Promise<number> {
  if (!isCoinOfferCategory(userTypeKey)) return 0;
  try {
    return await awardProfileReward(userId, "details");
  } catch (error) {
    console.error("submitProfile: coins not credited.", error);
    return 0;
  }
}

export type CoinOffer = { coins: number } | null;

/**
 * The Step 2 offer for this member: the coins they would earn by submitting,
 * or null when they must not see it (a category with no Step 2 such as
 * Individual Customer, rewards switched off, or the reward already given).
 */
export async function readCoinOffer(userId: string): Promise<CoinOffer> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { userType: { select: { key: true, requiresVerification: true } } },
  });
  if (!user?.userType.requiresVerification || !isCoinOfferCategory(user.userType.key)) return null;
  const rules = await getSetting("coins.rules");
  if (!rules.enabled || rules.detailsReward <= 0) return null;
  const given = await db.coinLedger.findFirst({
    where: { userId, reason: "earn_profile", reference: "details" },
    select: { id: true },
  });
  return given ? null : { coins: rules.detailsReward };
}

/** The corrections (profile fields and documents) our team asked for, if any. */
export async function readRequestedCorrections(userId: string): Promise<string[]> {
  const latest = await db.verificationComment.findFirst({
    where: { userId, decision: "info_required" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { fields: true },
  });
  return fieldList(latest?.fields);
}
