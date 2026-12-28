import "server-only";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { admin as copy } from "@/content/admin";
import type { Prisma } from "@/generated/prisma/client";
import { sortField, type Sort } from "@/lib/admin-sort";
import { profileKindOf } from "@/lib/categories";
import { indianStateCodes } from "@/lib/india";
import { interestKeys } from "@/lib/interests";
import { profileFieldsFor } from "@/lib/professional-profile";
import { toIndianE164 } from "@/lib/phone";
import {
  canMoveStatus,
  requiredDocumentsFor,
  verificationStatuses,
  type DocumentType,
  type VerificationStatusValue,
} from "@/lib/verification";
import { newId } from "@/server/auth/admin";
import { isCommonPassword } from "@/server/auth/common-passwords";
import {
  isPlaceholderEmail,
  placeholderEmailFor,
} from "@/server/auth/placeholder-email";
import { passwordPolicy } from "@/server/auth/policy";
import { db } from "@/server/db";
import { syncPrimaryRole } from "@/server/roles/mirror";
import { deleteFilesQuietly } from "@/server/storage";
import {
  documentKeysOf,
  recordDecision,
  sendDecisions,
} from "@/server/verification/documents";
import {
  createdFields,
  diffFields,
  logAdminAction,
  readActivity,
  type ActivityItem,
} from "./audit";
import { blankToNull, checkbox } from "./form";

// User management for the admin panel: list and search, detail, create,
// edit, approve/reject and delete. Callers (server actions) check the admin
// session first and pass the admin's id as `actorId`.

export { verificationStatuses };
export type VerificationStatus = VerificationStatusValue;

export const userRoles = ["user", "admin"] as const;
export type UserRole = (typeof userRoles)[number];

export const USERS_PAGE_SIZE = 25;
export const USER_SORTS = ["joined", "name"] as const;
export const USER_SORT_DEFAULT: Sort<(typeof USER_SORTS)[number]> = { key: "joined", dir: "desc" };

/** The most ids one bulk action may touch. */
export const BULK_LIMIT = 100;

// ─── List ───────────────────────────────────────────────────────────────────

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/**
 * Filters from the users page URL. Anything invalid is dropped rather than
 * failing, so a bad link still shows the list.
 */
export const userFiltersSchema = z.object({
  q: z.preprocess(first, z.string().trim().max(100).optional()).catch(undefined),
  type: z
    .preprocess(first, z.string().regex(/^[a-z0-9_-]{1,40}$/).optional())
    .catch(undefined),
  status: z
    .preprocess(first, z.enum(verificationStatuses).optional())
    .catch(undefined),
  role: z.preprocess(first, z.enum(userRoles).optional()).catch(undefined),
  // A10: professional role (doctor, student, stockist...) and discipline of
  // the main category or any additional role, location (the member's
  // addresses and professional profile), qualification, interests, purchase
  // history and the separate promotional-message choice.
  roleKey: z.preprocess(first, z.string().regex(/^[a-z0-9_-]{1,40}$/).optional()).catch(undefined),
  discipline: z.preprocess(first, z.string().regex(/^[a-z0-9_-]{1,40}$/).optional()).catch(undefined),
  state: z.preprocess(first, z.enum(indianStateCodes).optional()).catch(undefined),
  city: z.preprocess(first, z.string().trim().max(100).optional()).catch(undefined),
  qualification: z.preprocess(first, z.string().trim().max(100).optional()).catch(undefined),
  interest: z.preprocess(first, z.enum(interestKeys).optional()).catch(undefined),
  purchase: z.preprocess(first, z.enum(["ordered", "none"]).optional()).catch(undefined),
  minSpend: z.preprocess(first, z.coerce.number().int().min(1).max(100_000_000).optional()).catch(undefined),
  promo: z.preprocess(first, z.enum(["allowed"]).optional()).catch(undefined),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000)).catch(1),
  sort: sortField(USER_SORTS, USER_SORT_DEFAULT),
});

export type UserFilters = z.infer<typeof userFiltersSchema>;

export type UserRow = {
  id: string;
  name: string;
  /** Null for phone-only accounts (their placeholder email is never shown). */
  email: string | null;
  phoneNumber: string | null;
  userTypeKey: string;
  userTypeLabel: string;
  requiresVerification: boolean;
  role: UserRole;
  verificationStatus: VerificationStatus;
  createdAt: Date;
};

const rowSelect = {
  id: true,
  name: true,
  email: true,
  phoneNumber: true,
  role: true,
  verificationStatus: true,
  createdAt: true,
  userType: { select: { key: true, label: true, requiresVerification: true } },
} satisfies Prisma.UserSelect;

type RowRecord = Prisma.UserGetPayload<{ select: typeof rowSelect }>;

function toRow(user: RowRecord): UserRow {
  return {
    id: user.id,
    name: user.name,
    email: isPlaceholderEmail(user.email) ? null : user.email,
    phoneNumber: user.phoneNumber,
    userTypeKey: user.userType.key,
    userTypeLabel: user.userType.label,
    requiresVerification: user.userType.requiresVerification,
    role: user.role,
    verificationStatus: user.verificationStatus,
    createdAt: user.createdAt,
  };
}

function searchWhere(q: string | undefined): Prisma.UserWhereInput {
  if (!q) return {};
  const or: Prisma.UserWhereInput[] = [
    { name: { contains: q } },
    { email: { contains: q } },
  ];
  // Phone numbers are stored as +91XXXXXXXXXX; match typed digits in them.
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 3) {
    const national =
      digits.length > 10 && digits.startsWith("91") ? digits.slice(2) : digits;
    or.push({ phoneNumber: { contains: national } });
  }
  return { OR: or };
}

/** Orders that count as a purchase: paid, and not cancelled, failed or waiting. */
const purchasedStatuses = ["paid", "processing", "shipped", "delivered"] as const;

/** True when any of the A10 filters beyond search, type, status and role is set. */
export const hasMemberFilters = (filters: UserFilters): boolean =>
  Boolean(
    filters.roleKey ||
      filters.discipline ||
      filters.state ||
      filters.city ||
      filters.qualification ||
      filters.interest ||
      filters.purchase ||
      filters.minSpend ||
      filters.promo,
  );

/**
 * The database condition for the users list and the message-list export. A
 * category filter (type, role, discipline) matches the main category or any
 * additional role; the status filter likewise. Everything is checked in the
 * database, nothing from the browser is trusted.
 */
export async function userWhere(filters: UserFilters): Promise<Prisma.UserWhereInput> {
  const and: Prisma.UserWhereInput[] = [searchWhere(filters.q)];
  const typeFilter: Prisma.UserTypeWhereInput = {
    ...(filters.type ? { key: filters.type } : {}),
    ...(filters.roleKey ? { roleKey: filters.roleKey } : {}),
    ...(filters.discipline ? { discipline: filters.discipline } : {}),
  };
  if (Object.keys(typeFilter).length > 0 || filters.status) {
    // One condition on the main category, one on an additional role.
    and.push({
      OR: [
        {
          userType: typeFilter,
          ...(filters.status ? { verificationStatus: filters.status } : {}),
        },
        {
          accountRoles: {
            some: {
              isPrimary: false,
              userType: typeFilter,
              ...(filters.status ? { status: filters.status } : {}),
            },
          },
        },
      ],
    });
  }
  if (filters.state || filters.city) {
    const address: Prisma.AddressWhereInput = {
      ...(filters.state ? { state: filters.state } : {}),
      ...(filters.city ? { city: { contains: filters.city } } : {}),
    };
    // A professional's own address (Step 2) lives in the profile's details; the
    // city is matched without regard to case, with the value passed as a parameter.
    const profile: Prisma.ProfessionalProfileWhereInput[] = [];
    if (filters.state) profile.push({ details: { path: "$.addressState", equals: filters.state } });
    if (filters.city) {
      const like = `%${filters.city.toLowerCase().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
      const rows = await db.$queryRaw<{ userId: string }[]>`
        SELECT userId FROM ProfessionalProfile
        WHERE LOWER(JSON_UNQUOTE(JSON_EXTRACT(details, '$.addressCity'))) LIKE ${like}`;
      profile.push({ userId: { in: rows.map((row) => row.userId) } });
    }
    and.push({
      OR: [{ addresses: { some: address } }, { professionalProfile: { is: { AND: profile } } }],
    });
  }
  if (filters.qualification) {
    and.push({
      OR: [
        { professionalProfile: { is: { qualification: { contains: filters.qualification } } } },
        { accountRoles: { some: { qualification: { contains: filters.qualification } } } },
      ],
    });
  }
  if (filters.interest) and.push({ interests: { some: { interest: filters.interest } } });
  if (filters.purchase === "ordered") {
    and.push({ orders: { some: { status: { in: [...purchasedStatuses] } } } });
  } else if (filters.purchase === "none") {
    and.push({ orders: { none: { status: { in: [...purchasedStatuses] } } } });
  }
  if (filters.minSpend) {
    const spenders = await db.order.groupBy({
      by: ["userId"],
      where: { userId: { not: null }, status: { in: [...purchasedStatuses] } },
      _sum: { totalPaise: true },
      having: { totalPaise: { _sum: { gte: filters.minSpend * 100 } } },
    });
    and.push({ id: { in: spenders.flatMap((row) => (row.userId ? [row.userId] : [])) } });
  }
  // Promotional messages are the member's own separate choice (marketingOptIn).
  if (filters.promo === "allowed") and.push({ marketingOptIn: true });
  return { AND: and, role: filters.role };
}

export async function listUsers(filters: UserFilters): Promise<{
  rows: UserRow[];
  total: number;
  page: number;
  pageCount: number;
}> {
  const where = await userWhere(filters);
  const total = await db.user.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const users = await db.user.findMany({
    where,
    select: rowSelect,
    orderBy:
      filters.sort.key === "name"
        ? [{ name: filters.sort.dir }, { createdAt: "desc" }, { id: "asc" }]
        : [{ createdAt: filters.sort.dir }, { id: "asc" }],
    skip: (page - 1) * USERS_PAGE_SIZE,
    take: USERS_PAGE_SIZE,
  });
  return { rows: users.map(toRow), total, page, pageCount };
}

export type ApprovalRow = UserRow & {
  /** When the full set of documents came in; null while some are missing. */
  submittedAt: Date | null;
  documentCount: number;
  requiredCount: number;
};

/**
 * Professional accounts waiting for a decision: those with all documents in
 * first (longest waiting first), then those still uploading.
 */
export async function listPendingApprovals(): Promise<ApprovalRow[]> {
  const users = await db.user.findMany({
    where: {
      verificationStatus: "pending",
      userType: { requiresVerification: true },
    },
    select: {
      ...rowSelect,
      verificationSubmittedAt: true,
      documents: { select: { documentType: true } },
    },
    orderBy: [
      { verificationSubmittedAt: { sort: "asc", nulls: "last" } },
      { createdAt: "asc" },
      { id: "asc" },
    ],
    take: 200,
  });
  return users.map((user) => {
    const required = requiredDocumentsFor(user.userType.key);
    return {
      ...toRow(user),
      submittedAt: user.verificationSubmittedAt,
      documentCount: user.documents.filter((document) =>
        required.includes(document.documentType as DocumentType),
      ).length,
      requiredCount: required.length,
    };
  });
}

export type UserTypeOption = {
  id: number;
  key: string;
  label: string;
  requiresVerification: boolean;
  active: boolean;
};

export async function listUserTypes(): Promise<UserTypeOption[]> {
  return db.userType.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      key: true,
      label: true,
      requiresVerification: true,
      active: true,
    },
  });
}

// ─── Detail ─────────────────────────────────────────────────────────────────

export type UserDetail = UserRow & {
  userTypeId: number;
  emailVerified: boolean;
  phoneNumberVerified: boolean;
  marketingOptIn: boolean;
  termsAcceptedAt: Date;
  hasPassword: boolean;
  history: ActivityItem[];
};

export async function getUserDetail(id: string): Promise<UserDetail | null> {
  const user = await db.user.findUnique({
    where: { id },
    select: {
      ...rowSelect,
      userTypeId: true,
      emailVerified: true,
      phoneNumberVerified: true,
      marketingOptIn: true,
      termsAcceptedAt: true,
      // Only whether a password exists, never the hash.
      accounts: { where: { providerId: "credential" }, select: { id: true } },
    },
  });
  if (!user) return null;
  const history = await readActivity({
    resource: "User",
    resourceId: id,
    take: 20,
  });
  return {
    ...toRow(user),
    userTypeId: user.userTypeId,
    emailVerified: isPlaceholderEmail(user.email) ? false : user.emailVerified,
    phoneNumberVerified: user.phoneNumberVerified,
    marketingOptIn: user.marketingOptIn,
    termsAcceptedAt: user.termsAcceptedAt,
    hasPassword: user.accounts.length > 0,
    history,
  };
}

// ─── Create and edit ────────────────────────────────────────────────────────

const errors = copy.userForm.errors;

/** Fields shared by the add and edit forms. */
export const userInputSchema = z
  .object({
    name: z
      .string({ error: errors.name })
      .trim()
      .min(2, errors.name)
      .max(80, errors.name),
    email: z.preprocess(
      blankToNull,
      z
        .string({ error: errors.email })
        .trim()
        .toLowerCase()
        .max(191, errors.email)
        .pipe(z.email({ error: errors.email }))
        .refine((email) => !isPlaceholderEmail(email), errors.email)
        .nullable(),
    ),
    phone: z.preprocess(
      blankToNull,
      z
        .string({ error: errors.phone })
        .max(32, errors.phone)
        .transform((value, ctx) => {
          const e164 = toIndianE164(value);
          if (!e164) {
            ctx.addIssue({ code: "custom", message: errors.phone });
            return z.NEVER;
          }
          return e164;
        })
        .nullable(),
    ),
    userTypeId: z.coerce
      .number({ error: errors.userType })
      .int(errors.userType)
      .positive(errors.userType),
    role: z.enum(userRoles, { error: errors.userType }),
    verificationStatus: z.enum(verificationStatuses),
    marketingOptIn: checkbox,
    password: z.preprocess(
      (value) => (value === undefined || value === "" ? null : value),
      z.string().max(passwordPolicy.maxLength, errors.password).nullable(),
    ),
  })
  .refine((input) => input.email !== null || input.phone !== null, {
    path: ["email"],
    message: errors.contactRequired,
  })
  .transform(({ phone, ...input }) => ({ ...input, phoneNumber: phone }));

export type UserInput = z.infer<typeof userInputSchema>;

export type UserResult =
  | { ok: true; id: string }
  | { ok: false; fieldErrors: Record<string, string> };

/** Customers are always "none"; professional types can't be "none". */
function statusForType(
  status: VerificationStatus,
  requiresVerification: boolean,
): VerificationStatus {
  if (!requiresVerification) return "none";
  return status === "none" ? "incomplete" : status;
}

function passwordProblem(password: string, role: UserRole): string | null {
  const min =
    role === "admin" ? passwordPolicy.adminMinLength : passwordPolicy.minLength;
  if (password.length < min || isCommonPassword(password)) {
    return role === "admin"
      ? errors.adminPassword(passwordPolicy.adminMinLength)
      : errors.password;
  }
  return null;
}

async function contactConflicts(
  tx: Prisma.TransactionClient,
  input: { email: string; phoneNumber: string | null },
  exceptId?: string,
): Promise<Record<string, string>> {
  const conflicts: Record<string, string> = {};
  const byEmail = await tx.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (byEmail && byEmail.id !== exceptId) {
    // A placeholder email clash means the phone is taken.
    if (isPlaceholderEmail(input.email)) conflicts.phone = errors.phoneTaken;
    else conflicts.email = errors.emailTaken;
  }
  if (input.phoneNumber) {
    const byPhone = await tx.user.findUnique({
      where: { phoneNumber: input.phoneNumber },
      select: { id: true },
    });
    if (byPhone && byPhone.id !== exceptId) conflicts.phone = errors.phoneTaken;
  }
  return conflicts;
}

async function userTypeOrError(
  tx: Prisma.TransactionClient,
  userTypeId: number,
): Promise<{ id: number; requiresVerification: boolean } | null> {
  return tx.userType.findFirst({
    where: { id: userTypeId, active: true },
    select: { id: true, requiresVerification: true },
  });
}

/** Loggable fields of a user (no secrets). */
function auditView(user: {
  name: string;
  email: string;
  phoneNumber: string | null;
  userTypeId: number;
  role: string;
  verificationStatus: string;
  marketingOptIn: boolean;
}) {
  return {
    name: user.name,
    email: isPlaceholderEmail(user.email) ? null : user.email,
    phoneNumber: user.phoneNumber,
    userTypeId: user.userTypeId,
    role: user.role,
    verificationStatus: user.verificationStatus,
    marketingOptIn: user.marketingOptIn,
  };
}

/**
 * Creates an account. Without an email the account gets the phone
 * placeholder email, like a phone sign-up. With a password it can also sign in
 * by email/phone + password.
 */
export async function createUser(
  input: UserInput,
  actorId: string,
): Promise<UserResult> {
  // Admin accounts come from an invite (src/server/admin/admins.ts), which
  // sets their role and makes them set up two-factor.
  if (input.role === "admin") {
    return { ok: false, fieldErrors: { role: errors.adminByInvite } };
  }
  if (input.password) {
    const problem = passwordProblem(input.password, input.role);
    if (problem) return { ok: false, fieldErrors: { password: problem } };
  }
  const passwordHash = input.password
    ? await hashPassword(input.password)
    : null;

  return db.$transaction(async (tx) => {
    const type = await userTypeOrError(tx, input.userTypeId);
    if (!type) return { ok: false, fieldErrors: { userTypeId: errors.userType } };

    // The schema guarantees an email or a phone number.
    const email = input.email ?? placeholderEmailFor(input.phoneNumber ?? "");
    const conflicts = await contactConflicts(tx, {
      email,
      phoneNumber: input.phoneNumber,
    });
    if (Object.keys(conflicts).length) return { ok: false, fieldErrors: conflicts };

    const id = newId();
    const data = {
      name: input.name,
      email,
      phoneNumber: input.phoneNumber,
      userTypeId: type.id,
      role: input.role,
      verificationStatus: statusForType(
        input.verificationStatus,
        type.requiresVerification,
      ),
      marketingOptIn: input.marketingOptIn,
    };
    await tx.user.create({
      data: {
        id,
        ...data,
        // Required column; the person accepts the terms when they sign in.
        termsAcceptedAt: new Date(),
        accounts: passwordHash
          ? {
              create: {
                id: newId(),
                accountId: id,
                providerId: "credential",
                password: passwordHash,
              },
            }
          : undefined,
      },
    });
    await syncPrimaryRole(id, tx);
    await logAdminAction(tx, {
      actorId,
      action: "user.create",
      resource: "User",
      resourceId: id,
      changes: {
        ...createdFields(auditView(data)),
        ...(passwordHash ? { password: { from: null, to: "set" } } : {}),
      },
    });
    return { ok: true, id };
  });
}

/**
 * Saves the edit form. Changing the email or phone marks it unverified.
 * Changing the role signs the user out everywhere. An admin can't remove
 * their own admin role.
 */
export async function updateUser(
  id: string,
  input: UserInput,
  actorId: string,
): Promise<UserResult | null> {
  if (id === actorId && input.role !== "admin") {
    return { ok: false, fieldErrors: { role: errors.selfRole } };
  }
  return db.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id } });
    if (!existing) return null;
    if (input.role === "admin" && existing.role !== "admin") {
      return { ok: false, fieldErrors: { role: errors.adminByInvite } };
    }

    const type = await userTypeOrError(tx, input.userTypeId);
    if (!type) return { ok: false, fieldErrors: { userTypeId: errors.userType } };

    const email = input.email ?? placeholderEmailFor(input.phoneNumber ?? "");
    const conflicts = await contactConflicts(
      tx,
      { email, phoneNumber: input.phoneNumber },
      id,
    );
    if (Object.keys(conflicts).length) return { ok: false, fieldErrors: conflicts };

    const data = {
      name: input.name,
      email,
      phoneNumber: input.phoneNumber,
      userTypeId: type.id,
      role: input.role,
      verificationStatus: statusForType(
        input.verificationStatus,
        type.requiresVerification,
      ),
      marketingOptIn: input.marketingOptIn,
    };
    const changes = diffFields(auditView(existing), auditView(data));
    if (Object.keys(changes).length === 0) return { ok: true, id };

    await tx.user.update({
      where: { id },
      data: {
        ...data,
        emailVerified: email === existing.email ? undefined : false,
        phoneNumberVerified:
          data.phoneNumber === existing.phoneNumber ? undefined : false,
      },
    });
    await syncPrimaryRole(id, tx);
    if (data.role !== existing.role) {
      await tx.session.deleteMany({ where: { userId: id } });
      if (existing.role === "admin") {
        // Demoted: no admin role and no authenticator left behind.
        await tx.user.update({
          where: { id },
          data: { adminRole: null, twoFactorEnabled: false },
        });
        await tx.twoFactor.deleteMany({ where: { userId: id } });
      }
    }
    await logAdminAction(tx, {
      actorId,
      action: "user.update",
      resource: "User",
      resourceId: id,
      changes,
    });
    return { ok: true, id };
  });
}

// ─── Approve, reject, delete ────────────────────────────────────────────────

export const userIdsSchema = z
  .array(z.string().trim().min(1).max(64))
  .min(1)
  .max(BULK_LIMIT);

export const noteSchema = z.preprocess(
  blankToNull,
  z.string().trim().max(500).nullable(),
);

/**
 * Sets the verification decision on users whose type needs verification;
 * others are skipped. Approving or declining ends the review; to ask for
 * specific corrections instead, use requestCorrections(). Each changed user gets an audit row and a decision in
 * their verification history (the note is the comment; on a rejection the
 * professional sees it as the reason), and is then told by email or SMS.
 */
export async function decideVerification(
  ids: string[],
  decision: "approved" | "rejected",
  note: string | null,
  actorId: string,
): Promise<{ changed: number; skipped: number }> {
  const unique = [...new Set(ids)].slice(0, BULK_LIMIT);
  const decided = await db.$transaction(async (tx) => {
    const users = await tx.user.findMany({
      where: { id: { in: unique } },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        verificationStatus: true,
        userType: { select: { requiresVerification: true } },
      },
    });
    const changed: typeof users = [];
    for (const user of users) {
      if (!user.userType.requiresVerification) continue;
      await tx.user.update({
        where: { id: user.id },
        data: { verificationStatus: decision },
      });
      await syncPrimaryRole(user.id, tx);
      await recordDecision(tx, {
        userId: user.id,
        decision,
        comment: note,
        actorId,
      });
      await logAdminAction(tx, {
        actorId,
        action: decision === "approved" ? "user.approve" : "user.reject",
        resource: "User",
        resourceId: user.id,
        changes: diffFields(
          { verificationStatus: user.verificationStatus },
          { verificationStatus: decision },
        ),
        note,
      });
      changed.push(user);
    }
    return changed;
  });
  // The 1,000-coin reward is NOT given here: it is awarded once, when the
  // member submits the Step 2 profile (src/server/verification/profile.ts).
  await sendDecisions(decided, decision, note);
  return { changed: decided.length, skipped: unique.length - decided.length };
}

/**
 * Asks one professional for specific corrections: the status becomes
 * "info_required", the message and the named profile fields and documents
 * are saved in their decision history, and the professional is told. The
 * rest of their application is kept. Only an application that is with the
 * team (pending, or corrections already asked) can be sent back.
 */
export async function requestCorrections(
  userId: string,
  note: string,
  fields: string[],
  actorId: string,
): Promise<{ ok: true } | { ok: false; error: "notProfessional" | "notWithTeam" }> {
  type Checked =
    | { error: "notProfessional" | "notWithTeam" }
    | { user: { id: string; name: string; email: string; phoneNumber: string | null } };
  let allowed = new Set<string>();
  const checked: Checked = await db.$transaction(async (tx): Promise<Checked> => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        verificationStatus: true,
        userType: { select: { key: true, requiresVerification: true } },
      },
    });
    if (!user?.userType.requiresVerification) return { error: "notProfessional" as const };
    // Only items that exist on this member's form or document list.
    allowed = new Set<string>([
      ...profileFieldsFor(profileKindOf(user.userType.key)).map((field) => field.key),
      ...requiredDocumentsFor(user.userType.key),
    ]);
    if (!canMoveStatus(user.verificationStatus, "info_required") || user.verificationStatus === "none") {
      return { error: "notWithTeam" as const };
    }
    await tx.user.update({
      where: { id: user.id },
      data: { verificationStatus: "info_required" },
    });
    await syncPrimaryRole(user.id, tx);
    await recordDecision(tx, {
      userId: user.id,
      decision: "info_required",
      comment: note,
      actorId,
      fields: fields.filter((field) => allowed.has(field)),
    });
    await logAdminAction(tx, {
      actorId,
      action: "user.request_corrections",
      resource: "User",
      resourceId: user.id,
      changes: diffFields(
        { verificationStatus: user.verificationStatus },
        { verificationStatus: "info_required" },
      ),
      note,
    });
    return { user };
  });
  if ("error" in checked) return { ok: false, error: checked.error };
  await sendDecisions(
    [checked.user],
    "info_required",
    note,
    fields.filter((field) => allowed.has(field)),
  );
  return { ok: true };
}

/**
 * Deletes users with their sessions and sign-in details. The acting admin's
 * own account is never deleted (it's counted as skipped).
 */
export async function deleteUsers(
  ids: string[],
  actorId: string,
): Promise<{ changed: number; skipped: number }> {
  const unique = [...new Set(ids)].slice(0, BULK_LIMIT);
  const deletable = unique.filter((id) => id !== actorId);
  // Uploaded files aren't in the database, so they're removed separately.
  const fileKeys = await documentKeysOf(deletable);
  const result = await db.$transaction(async (tx) => {
    const users = await tx.user.findMany({
      // Admin accounts are removed from the Admins page, not in bulk here.
      where: { id: { in: deletable }, role: { not: "admin" } },
      select: {
        id: true,
        name: true,
        role: true,
        userType: { select: { key: true } },
      },
    });
    for (const user of users) {
      await logAdminAction(tx, {
        actorId,
        action: "user.delete",
        resource: "User",
        resourceId: user.id,
        changes: createdFields({
          name: user.name,
          userType: user.userType.key,
          role: user.role,
        }),
      });
    }
    // Sessions and accounts go with their users (onDelete: Cascade).
    const { count } = await tx.user.deleteMany({
      where: { id: { in: users.map((user) => user.id) } },
    });
    return { changed: count, skipped: unique.length - count };
  });
  if (result.changed > 0) await deleteFilesQuietly(fileKeys);
  return result;
}
