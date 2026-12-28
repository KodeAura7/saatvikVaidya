import "server-only";
import { z } from "zod";
import { categoryGroups, profileKindOf } from "@/lib/categories";
import { profileFieldsFor } from "@/lib/professional-profile";
import { canMoveStatus, requiredDocumentsFor, verificationStatuses, type DocumentType, type VerificationStatusValue } from "@/lib/verification";
import { db } from "@/server/db";
import { isPlaceholderEmail } from "@/server/auth/placeholder-email";
import { sendDecisions, fieldList } from "@/server/verification/documents";
import type { Recipient } from "@/server/notify/verification";
import { valuesOf } from "@/server/verification/profile";
import { diffFields, logAdminAction } from "./audit";

// Per-role review (A9, A10). The primary category is reviewed as before (on
// the User row, see ./users.ts); every additional role is an AccountRole
// that is approved, declined or sent back for corrections on its own, with
// the reviewer and the time recorded on the role and in its decision history.
// Callers (server actions) check the approvals admin session first.

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);
const groupKeys = categoryGroups.map((group) => group.key) as [string, ...string[]];

/** The approvals page filters. Anything invalid is dropped; no status means "pending". */
export const approvalFiltersSchema = z.object({
  group: z.preprocess(first, z.enum(groupKeys).optional()).catch(undefined),
  status: z
    .preprocess(first, z.enum([...verificationStatuses, "all"]).default("pending"))
    .catch("pending"),
  scope: z.preprocess(first, z.enum(["primary", "additional"]).optional()).catch(undefined),
});
export type ApprovalFilters = z.infer<typeof approvalFiltersSchema>;

export type ApprovalItem = {
  /** Unique row key: "u:<userId>" for a primary category, "r:<roleId>". */
  key: string;
  userId: string;
  /** Null for the primary category. */
  roleId: number | null;
  name: string;
  userTypeKey: string;
  userTypeLabel: string;
  groupKey: string;
  groupLabel: string;
  status: VerificationStatusValue;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewedByName: string | null;
  /** Primary only: documents uploaded of those required. */
  documentCount: number;
  requiredCount: number;
};

const groupLabelOf = (key: string) => categoryGroups.find((group) => group.key === key)?.label ?? key;

const limit = 200;

/**
 * Every professional review, per role and status: primary categories and
 * additional roles together, optionally by category group, newest decision
 * data included. Pending first, oldest waiting first.
 */
export async function listApprovals(filters: ApprovalFilters): Promise<ApprovalItem[]> {
  const status = filters.status === "all" ? undefined : filters.status;
  const items: ApprovalItem[] = [];

  if (filters.scope !== "additional") {
    const users = await db.user.findMany({
      where: {
        verificationStatus: status ?? { not: "none" },
        userType: {
          requiresVerification: true,
          ...(filters.group ? { categoryGroup: filters.group } : {}),
        },
      },
      select: {
        id: true,
        name: true,
        verificationStatus: true,
        verificationSubmittedAt: true,
        userType: { select: { key: true, label: true, categoryGroup: true } },
        documents: { select: { documentType: true } },
        verificationComments: {
          where: { accountRoleId: null, decision: { in: ["approved", "rejected"] } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 1,
          select: { createdAt: true, author: { select: { name: true } } },
        },
      },
      orderBy: [{ verificationSubmittedAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }],
      take: limit,
    });
    for (const user of users) {
      const required = requiredDocumentsFor(user.userType.key);
      const decided = user.verificationComments[0];
      items.push({
        key: `u:${user.id}`,
        userId: user.id,
        roleId: null,
        name: user.name,
        userTypeKey: user.userType.key,
        userTypeLabel: user.userType.label,
        groupKey: user.userType.categoryGroup,
        groupLabel: groupLabelOf(user.userType.categoryGroup),
        status: user.verificationStatus,
        submittedAt: user.verificationSubmittedAt,
        reviewedAt: decided?.createdAt ?? null,
        reviewedByName: decided?.author?.name ?? null,
        documentCount: user.documents.filter((doc) => required.includes(doc.documentType as DocumentType)).length,
        requiredCount: required.length,
      });
    }
  }

  if (filters.scope !== "primary") {
    const roles = await db.accountRole.findMany({
      where: {
        isPrimary: false,
        status: status ?? { not: "none" },
        ...(filters.group ? { userType: { categoryGroup: filters.group } } : {}),
      },
      select: {
        id: true,
        status: true,
        submittedAt: true,
        reviewedAt: true,
        reviewedBy: { select: { name: true } },
        user: { select: { id: true, name: true } },
        userType: { select: { key: true, label: true, categoryGroup: true } },
      },
      orderBy: [{ submittedAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }],
      take: limit,
    });
    for (const role of roles) {
      items.push({
        key: `r:${role.id}`,
        userId: role.user.id,
        roleId: role.id,
        name: role.user.name,
        userTypeKey: role.userType.key,
        userTypeLabel: role.userType.label,
        groupKey: role.userType.categoryGroup,
        groupLabel: groupLabelOf(role.userType.categoryGroup),
        status: role.status,
        submittedAt: role.submittedAt,
        reviewedAt: role.reviewedAt,
        reviewedByName: role.reviewedBy?.name ?? null,
        documentCount: 0,
        requiredCount: 0,
      });
    }
  }

  const rank = (item: ApprovalItem) => (item.status === "pending" ? 0 : item.status === "info_required" ? 1 : 2);
  return items.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER) ||
      a.key.localeCompare(b.key),
  );
}

// ─── One additional role ────────────────────────────────────────────────────

export type RoleReview = {
  roleId: number;
  userId: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  userTypeKey: string;
  userTypeLabel: string;
  status: VerificationStatusValue;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewedByName: string | null;
  draft: boolean;
  values: Record<string, string>;
  /** The member's main category, for context. */
  primaryLabel: string;
  history: {
    id: number;
    decision: "approved" | "rejected" | "info_required";
    comment: string | null;
    fields: string[];
    authorName: string | null;
    createdAt: Date;
  }[];
};

/** Everything the admin role review page shows (null: no such additional role). */
export async function readRoleReview(roleId: number): Promise<RoleReview | null> {
  const role = await db.accountRole.findFirst({
    where: { id: roleId, isPrimary: false },
    include: {
      userType: { select: { key: true, label: true } },
      reviewedBy: { select: { name: true } },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phoneNumber: true,
          userType: { select: { label: true } },
        },
      },
      decisions: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 50,
        include: { author: { select: { name: true } } },
      },
    },
  });
  if (!role) return null;
  return {
    roleId: role.id,
    userId: role.user.id,
    name: role.user.name,
    email: isPlaceholderEmail(role.user.email) ? null : role.user.email,
    phoneNumber: role.user.phoneNumber,
    userTypeKey: role.userType.key,
    userTypeLabel: role.userType.label,
    status: role.status,
    submittedAt: role.submittedAt,
    reviewedAt: role.reviewedAt,
    reviewedByName: role.reviewedBy?.name ?? null,
    draft: role.draft,
    values: valuesOf(profileKindOf(role.userType.key), role),
    primaryLabel: role.user.userType.label,
    history: role.decisions.map((row) => ({
      id: row.id,
      decision: row.decision,
      comment: row.comment,
      fields: fieldList(row.fields),
      authorName: row.author?.name ?? null,
      createdAt: row.createdAt,
    })),
  };
}

export type RoleDecisionResult = { ok: true } | { ok: false; error: "notFound" | "notWithTeam" };

/**
 * Approves or declines an additional role (the reason is the note). Only a
 * role that is with the team (pending, or corrections asked) or an earlier
 * decision may be decided; the reviewer and time are recorded on the role
 * and in its history. Approving unlocks only this role's benefits, and never
 * credits coins.
 */
export async function decideRole(
  roleId: number,
  decision: "approved" | "rejected",
  note: string | null,
  actorId: string,
): Promise<RoleDecisionResult> {
  type Outcome = { error: "notFound" | "notWithTeam" } | { user: Recipient };
  const result = await db.$transaction(async (tx): Promise<Outcome> => {
    const role = await tx.accountRole.findFirst({
      where: { id: roleId, isPrimary: false },
      select: {
        id: true,
        status: true,
        user: { select: { id: true, name: true, email: true, phoneNumber: true } },
      },
    });
    if (!role) return { error: "notFound" as const };
    if (!canMoveStatus(role.status, decision) || role.status === decision) {
      return { error: "notWithTeam" as const };
    }
    if (role.status === "none" || role.status === "incomplete") return { error: "notWithTeam" as const };
    const now = new Date();
    await tx.accountRole.update({
      where: { id: role.id },
      data: { status: decision, reviewedById: actorId, reviewedAt: now },
    });
    await tx.verificationComment.create({
      data: {
        userId: role.user.id,
        accountRoleId: role.id,
        authorId: actorId,
        decision,
        comment: note,
      },
    });
    await logAdminAction(tx, {
      actorId,
      action: decision === "approved" ? "role.approve" : "role.reject",
      resource: "AccountRole",
      resourceId: String(role.id),
      changes: diffFields({ status: role.status }, { status: decision }),
      note,
    });
    return { user: role.user };
  });
  if ("error" in result) return { ok: false, error: result.error };
  await sendDecisions([result.user], decision, note);
  return { ok: true };
}

/** Asks for specific corrections to an additional role (only while it is with the team). */
export async function requestRoleCorrections(
  roleId: number,
  note: string,
  fields: string[],
  actorId: string,
): Promise<RoleDecisionResult> {
  let allowed: string[] = [];
  type Outcome = { error: "notFound" | "notWithTeam" } | { user: Recipient };
  const result = await db.$transaction(async (tx): Promise<Outcome> => {
    const role = await tx.accountRole.findFirst({
      where: { id: roleId, isPrimary: false },
      select: {
        id: true,
        status: true,
        userType: { select: { key: true } },
        user: { select: { id: true, name: true, email: true, phoneNumber: true } },
      },
    });
    if (!role) return { error: "notFound" as const };
    if (role.status !== "pending" && role.status !== "info_required") return { error: "notWithTeam" as const };
    const known = new Set(profileFieldsFor(profileKindOf(role.userType.key)).map((field) => field.key));
    allowed = fields.filter((field) => known.has(field));
    await tx.accountRole.update({
      where: { id: role.id },
      data: { status: "info_required", reviewedById: actorId, reviewedAt: new Date() },
    });
    await tx.verificationComment.create({
      data: {
        userId: role.user.id,
        accountRoleId: role.id,
        authorId: actorId,
        decision: "info_required",
        comment: note,
        ...(allowed.length > 0 ? { fields: allowed } : {}),
      },
    });
    await logAdminAction(tx, {
      actorId,
      action: "role.request_corrections",
      resource: "AccountRole",
      resourceId: String(role.id),
      changes: diffFields({ status: role.status }, { status: "info_required" }),
      note,
    });
    return { user: role.user };
  });
  if ("error" in result) return { ok: false, error: result.error };
  await sendDecisions([result.user], "info_required", note, allowed);
  return { ok: true };
}
