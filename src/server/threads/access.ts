import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { canOpenRestrictedWithRoles } from "@/lib/roles";
import { restrictedAccessRoles } from "@/lib/threads";
import { categories } from "@/lib/categories";
import { db } from "@/server/db";
import { factsOf, readRoles } from "@/server/roles/roles";

// Who may open what in Dr. Talk, in one place (B10, B11).
//
// Restricted clinical cases (Thread.visibility = "restricted") open only for
// members our team has approved in a professional category, and for staff.
// The answer is read fresh from the database on every request: a share link,
// a notification or a saved item never grants access, because each of them
// ends in one of the queries below.

/** Visible to anyone signed in or not: not hidden, published, and not a restricted case. */
export const publicThreadWhere = { hidden: false, status: "published", visibility: "public" } as const;

/** Not hidden and published, restricted or not (the author's own operations on their talks). */
export const publishedThreadWhere = { hidden: false, status: "published" } as const;

/** May this member open restricted clinical cases (read from the database)? */
export async function canOpenRestricted(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) return false;
  if (user.role === "admin") return true;
  // Any approved professional role of the account opens them (A9), not only
  // the active one; a pending or declined role grants nothing.
  const set = await readRoles(userId);
  return canOpenRestrictedWithRoles(set ? factsOf(set.roles) : []);
}

/** The `where` for talks this member may open, published: restricted ones only if they may open those. */
export async function memberThreadWhere(userId: string): Promise<Prisma.ThreadWhereInput> {
  return (await canOpenRestricted(userId)) ? publishedThreadWhere : publicThreadWhere;
}

/** The account types (keys) of the professional categories that may open restricted cases. */
export const restrictedAccessTypeKeys: string[] = categories
  .filter((category) => restrictedAccessRoles.includes(category.role))
  .map((category) => category.key);

/**
 * Of these members, the ones who may open restricted cases now. Used to
 * choose who is told about a restricted case.
 */
export async function filterRestrictedAuthorised(userIds: string[]): Promise<string[]> {
  if (userIds.length === 0) return [];
  const rows = await db.user.findMany({
    where: {
      id: { in: userIds },
      OR: [
        { role: "admin" },
        { verificationStatus: "approved", userType: { key: { in: restrictedAccessTypeKeys } } },
        {
          accountRoles: {
            some: {
              isPrimary: false,
              status: "approved",
              userType: { key: { in: restrictedAccessTypeKeys } },
            },
          },
        },
      ],
    },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}
