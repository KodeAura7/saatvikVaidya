import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { profileKindOf } from "@/lib/categories";
import { db } from "@/server/db";

type Db = Prisma.TransactionClient | typeof db;

/**
 * Keeps the primary role's AccountRole row equal to the User row. A role of
 * the same category that was added earlier is dropped when it becomes the
 * primary category (the unique key is user and category).
 */
export async function syncPrimaryRole(userId: string, client: Db = db): Promise<void> {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: {
      userTypeId: true,
      verificationStatus: true,
      verificationSubmittedAt: true,
      userType: { select: { key: true } },
      professionalProfile: { select: { draft: true, submittedAt: true } },
    },
  });
  if (!user) return;
  const data = {
    userTypeId: user.userTypeId,
    status: user.verificationStatus,
    profileKind: profileKindOf(user.userType.key),
    draft: user.professionalProfile?.draft ?? true,
    submittedAt: user.professionalProfile?.submittedAt ?? user.verificationSubmittedAt,
  };
  const existing = await client.accountRole.findFirst({
    where: { userId, isPrimary: true },
    select: { id: true },
  });
  await client.accountRole.deleteMany({
    where: { userId, isPrimary: false, userTypeId: user.userTypeId },
  });
  if (existing) {
    await client.accountRole.update({ where: { id: existing.id }, data });
  } else {
    await client.accountRole.create({ data: { userId, isPrimary: true, ...data } });
  }
}
