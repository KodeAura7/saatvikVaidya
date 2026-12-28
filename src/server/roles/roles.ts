import "server-only";
import { categoryOf, profileKindOf, type ProfileKind } from "@/lib/categories";
import {
  cleanProfileValues,
  incompleteFields,
  isCoreField,
  type CoreFieldKey,
  type ProfileValues,
} from "@/lib/professional-profile";
import { addableCategories, type RoleFacts } from "@/lib/roles";
import type { VerificationStatusValue } from "@/lib/verification";
import { canMoveStatus } from "@/lib/verification";
import { db } from "@/server/db";
import { notifyAdminsOfUpload, sendDocumentReceived } from "@/server/notify/verification";
import { fieldList } from "@/server/verification/documents";
import { valuesOf } from "@/server/verification/profile";

export { syncPrimaryRole } from "./mirror";

// Several roles on one account (A9). The primary category lives on the User
// row (userTypeId, verificationStatus) and is the source of truth; its
// AccountRole row is a mirror kept in step by syncPrimaryRole. Every
// additional role has its own Step 2 profile and review. Callers check the
// session first and pass the signed-in user's id; nothing here trusts the
// browser about who may do what.
//
// Adding a role or submitting its profile never touches the account, its
// orders, coins, posts or saved items, and never awards the 1,000 coins: that
// reward is once per account and is only given by submitProfile (the primary
// profile), through the coin ledger's unique key.

export type RoleView = {
  /** AccountRole id; null for the primary category (read from the User row). */
  id: number | null;
  isPrimary: boolean;
  userTypeKey: string;
  label: string;
  status: VerificationStatusValue;
  /** The designation from a submitted profile, shown beside the name on posts. */
  designation: string | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  /** The role the member is acting as in Dr. Talk. */
  active: boolean;
};

export type RoleSet = { roles: RoleView[]; active: RoleView };

/** All roles of an account, primary first, read fresh from the database (null for an unknown id). */
export async function readRoles(userId: string): Promise<RoleSet | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      activeRoleId: true,
      verificationStatus: true,
      verificationSubmittedAt: true,
      userType: { select: { key: true, label: true } },
      professionalProfile: { select: { designation: true, draft: true, submittedAt: true } },
      accountRoles: {
        where: { isPrimary: false },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          status: true,
          designation: true,
          draft: true,
          submittedAt: true,
          reviewedAt: true,
          userType: { select: { key: true, label: true } },
        },
      },
      verificationComments: {
        where: { accountRoleId: null, decision: { in: ["approved", "rejected"] } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 1,
        select: { createdAt: true },
      },
    },
  });
  if (!user) return null;
  const activeId = user.accountRoles.some((role) => role.id === user.activeRoleId)
    ? user.activeRoleId
    : null;
  const primary: RoleView = {
    id: null,
    isPrimary: true,
    userTypeKey: user.userType.key,
    label: user.userType.label,
    status: user.verificationStatus,
    designation: user.professionalProfile && !user.professionalProfile.draft
      ? user.professionalProfile.designation
      : null,
    submittedAt: user.professionalProfile?.submittedAt ?? user.verificationSubmittedAt,
    reviewedAt: user.verificationComments[0]?.createdAt ?? null,
    active: activeId === null,
  };
  const extra: RoleView[] = user.accountRoles.map((role) => ({
    id: role.id,
    isPrimary: false,
    userTypeKey: role.userType.key,
    label: role.userType.label,
    status: role.status,
    designation: !role.draft ? role.designation : null,
    submittedAt: role.submittedAt,
    reviewedAt: role.reviewedAt,
    active: role.id === activeId,
  }));
  const roles = [primary, ...extra];
  return { roles, active: roles.find((role) => role.active) ?? primary };
}

/** What the pure rules in src/lib/roles.ts need, for every role of the account. */
export const factsOf = (roles: readonly RoleView[]): RoleFacts[] =>
  roles.map((role) => ({ userTypeKey: role.userTypeKey, status: role.status }));

// ─── Add, edit, submit ──────────────────────────────────────────────────────

export type AddRoleResult =
  | { ok: true; roleId: number }
  | { ok: false; error: "unknownCategory" | "alreadyHeld" | "notAllowed" };

/** Adds another role (incomplete until its profile is submitted). Nothing is unlocked by adding. */
export async function addRole(userId: string, userTypeKey: string): Promise<AddRoleResult> {
  const category = categoryOf(userTypeKey);
  if (!category) return { ok: false, error: "unknownCategory" };
  const set = await readRoles(userId);
  if (!set) return { ok: false, error: "notAllowed" };
  if (set.roles.some((role) => role.userTypeKey === userTypeKey)) {
    return { ok: false, error: "alreadyHeld" };
  }
  if (!addableCategories([]).some((item) => item.key === userTypeKey)) {
    return { ok: false, error: "notAllowed" };
  }
  const type = await db.userType.findFirst({
    where: { key: userTypeKey, active: true },
    select: { id: true },
  });
  if (!type) return { ok: false, error: "unknownCategory" };
  try {
    const role = await db.accountRole.create({
      data: {
        userId,
        userTypeId: type.id,
        status: "incomplete",
        profileKind: category.profileKind,
      },
      select: { id: true },
    });
    return { ok: true, roleId: role.id };
  } catch {
    // The unique key (account, category): added twice at once.
    return { ok: false, error: "alreadyHeld" };
  }
}

export type RoleProfileView = {
  roleId: number;
  userTypeKey: string;
  label: string;
  kind: ProfileKind;
  status: VerificationStatusValue;
  values: ProfileValues;
  draft: boolean;
  submittedAt: Date | null;
  /** The latest decline reason, while declined. */
  rejection: { comment: string | null } | null;
  /** The latest correction request, while corrections are asked for. */
  correction: { comment: string | null; fields: string[] } | null;
};

/** One additional role of this member with its profile, or null (not theirs). */
export async function readRoleProfile(
  userId: string,
  roleId: number,
): Promise<RoleProfileView | null> {
  const role = await db.accountRole.findFirst({
    where: { id: roleId, userId, isPrimary: false },
    include: {
      userType: { select: { key: true, label: true } },
      decisions: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 },
    },
  });
  if (!role) return null;
  const kind = profileKindOf(role.userType.key);
  const latest = role.decisions[0];
  return {
    roleId: role.id,
    userTypeKey: role.userType.key,
    label: role.userType.label,
    kind,
    status: role.status,
    values: valuesOf(kind, role),
    draft: role.draft,
    submittedAt: role.submittedAt,
    rejection:
      role.status === "rejected"
        ? { comment: latest?.decision === "rejected" ? latest.comment : null }
        : null,
    correction:
      role.status === "info_required"
        ? {
            comment: latest?.decision === "info_required" ? latest.comment : null,
            fields: latest?.decision === "info_required" ? fieldList(latest.fields) : [],
          }
        : null,
  };
}

function splitValues(values: ProfileValues) {
  const core: Partial<Record<CoreFieldKey, string | null>> = {};
  const details: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (isCoreField(key)) core[key] = value;
    else details[key] = value;
  }
  return { core, details };
}

export type RoleSaveResult =
  | { ok: true; values: ProfileValues }
  | { ok: false; error: "notFound" | "locked" };

/** Saves progress on an additional role's profile (any status except approved). */
export async function saveRoleDraft(
  userId: string,
  roleId: number,
  raw: Record<string, unknown>,
): Promise<RoleSaveResult> {
  const role = await db.accountRole.findFirst({
    where: { id: roleId, userId, isPrimary: false },
    select: { status: true, userType: { select: { key: true } } },
  });
  if (!role) return { ok: false, error: "notFound" };
  if (role.status === "approved") return { ok: false, error: "locked" };
  const kind = profileKindOf(role.userType.key);
  const values = cleanProfileValues(kind, raw);
  const { core, details } = splitValues(values);
  await db.accountRole.updateMany({
    // Not while an approval lands in between.
    where: { id: roleId, userId, status: { not: "approved" } },
    data: {
      qualification: core.qualification ?? null,
      registrationBody: core.registrationBody ?? null,
      registrationNumber: core.registrationNumber ?? null,
      organisation: core.organisation ?? null,
      designation: core.designation ?? null,
      field: core.field ?? null,
      contactName: core.contactName ?? null,
      details,
      ...(role.status === "none" ? { status: "incomplete" as const } : {}),
    },
  });
  return { ok: true, values };
}

export type RoleSubmitResult =
  | { ok: true; resubmitted: boolean }
  | { ok: false; error: "notFound" | "locked" | "alreadySubmitted" | "incomplete"; fields?: string[] };

/**
 * Sends an additional role for review (also Resubmit after corrections or a
 * decline). Needs every required field. Never credits coins.
 */
export async function submitRole(userId: string, roleId: number): Promise<RoleSubmitResult> {
  const role = await db.accountRole.findFirst({
    where: { id: roleId, userId, isPrimary: false },
    include: {
      userType: { select: { key: true, label: true } },
      user: { select: { id: true, name: true, email: true, phoneNumber: true } },
    },
  });
  if (!role) return { ok: false, error: "notFound" };
  if (role.status === "approved") return { ok: false, error: "locked" };
  if (role.status === "pending") return { ok: false, error: "alreadySubmitted" };
  if (!canMoveStatus(role.status, "pending")) return { ok: false, error: "locked" };
  const kind = profileKindOf(role.userType.key);
  const fields = incompleteFields(kind, valuesOf(kind, role));
  if (fields.length > 0) return { ok: false, error: "incomplete", fields };

  const now = new Date();
  const moved = await db.accountRole.updateMany({
    where: { id: roleId, userId, status: { in: ["none", "incomplete", "info_required", "rejected"] } },
    data: { status: "pending", draft: false, submittedAt: role.submittedAt ?? now },
  });
  if (moved.count === 0) return { ok: false, error: "locked" };
  try {
    const label = `${role.userType.label}`;
    await sendDocumentReceived(role.user, label, true);
    await notifyAdminsOfUpload(
      { ...role.user, userTypeLabel: role.userType.label },
      label,
      true,
      `/admin/approvals/role/${role.id}`,
    );
  } catch (error) {
    console.error("[roles] couldn't send a notification", error);
  }
  return {
    ok: true,
    resubmitted: role.status === "info_required" || role.status === "rejected",
  };
}

// ─── Active profile ─────────────────────────────────────────────────────────

/**
 * Chooses the role the member acts as in Dr. Talk: an additional role of
 * theirs, or null for the primary category. Any role may be chosen (a
 * pending role simply publishes nothing); the benefits come from its
 * approved status, read from the database on every request.
 */
export async function setActiveRole(
  userId: string,
  roleId: number | null,
): Promise<{ ok: boolean }> {
  if (roleId !== null) {
    const role = await db.accountRole.findFirst({
      where: { id: roleId, userId, isPrimary: false },
      select: { id: true },
    });
    if (!role) return { ok: false };
  }
  await db.user.update({ where: { id: userId }, data: { activeRoleId: roleId } });
  return { ok: true };
}
