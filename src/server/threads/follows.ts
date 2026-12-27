import "server-only";
import { z } from "zod";
import { categoryOf } from "@/lib/categories";
import {
  isVerifiedDoctor,
  profilePath,
  type PersonView,
  type ProfileView,
} from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { db } from "@/server/db";
import { filterRestrictedAuthorised, publicThreadWhere } from "@/server/threads/access";
import { isBlockedBy } from "@/server/threads/blocks";
import { logError } from "@/server/errors/record";
import {
  createNotifications,
  createNotificationsOrThrow,
} from "@/server/notifications/notifications";

// Dr. Talk follows, like Facebook's: any signed-in member can follow a
// verified doctor, and sees their new threads in the notifications and under
// the feed's "Following" pill. Only verified doctors have a profile page, so
// only they can be followed. The follower is always the session's user, never
// a form value.

const userId = z.string().trim().min(1).max(64);

/** How many people a profile's followers or following list shows. */
export const peopleLimit = 100;

const personSelect = {
  id: true,
  name: true,
  verificationStatus: true,
  userType: { select: { key: true } },
} as const;

type PersonRow = {
  id: string;
  name: string;
  verificationStatus: string;
  userType: { key: string };
};

const isDoctorRow = (row: PersonRow) =>
  isVerifiedDoctor({
    userTypeKey: row.userType.key,
    verificationStatus: row.verificationStatus,
  });

/**
 * The user if they can be followed from a post: a verified professional of
 * any category, or the official (staff) account. Verified doctors also have
 * a profile page; the others are followed from their posts only.
 */
async function findFollowable(id: string): Promise<PersonRow | null> {
  const row = await db.user.findUnique({
    where: { id },
    select: { ...personSelect, role: true },
  });
  if (!row) return null;
  const verified =
    row.verificationStatus === "approved" &&
    (categoryOf(row.userType.key)?.requiresVerification ?? false);
  return row.role === "admin" || verified ? row : null;
}

/** The user if they are a verified doctor (so they have a profile), else null. */
async function findDoctor(id: string): Promise<PersonRow | null> {
  const row = await db.user.findUnique({ where: { id }, select: personSelect });
  return row && isDoctorRow(row) ? row : null;
}

/**
 * A verified doctor's profile as `viewerId` sees it: counts, whether the
 * viewer follows them. Null for anyone else (customers have no profile).
 */
export async function readProfile(
  viewerId: string,
  rawId: unknown,
): Promise<ProfileView | null> {
  const id = userId.safeParse(rawId);
  if (!id.success) return null;
  const row = await db.user.findUnique({
    where: { id: id.data },
    select: {
      ...personSelect,
      createdAt: true,
      _count: {
        select: {
          threads: { where: publicThreadWhere },
          followers: true,
          following: true,
        },
      },
      followers: { where: { followerId: viewerId }, select: { followerId: true } },
    },
  });
  if (!row || !isDoctorRow(row)) return null;
  return {
    id: row.id,
    name: row.name,
    isDoctor: true,
    isMe: row.id === viewerId,
    followedByMe: row.followers.length > 0,
    postCount: row._count.threads,
    followerCount: row._count.followers,
    followingCount: row._count.following,
    memberSince: row.createdAt.toISOString(),
  };
}

export type FollowResult =
  | { ok: true; following: boolean }
  | { ok: false; error: "notFound" | "self" };

/**
 * Follows the doctor, or unfollows if `follow` is false. Following twice (or
 * unfollowing someone not followed) changes nothing. A new follow tells the
 * doctor in their notifications.
 */
export async function setFollow(
  followerId: string,
  rawTargetId: unknown,
  follow: boolean,
): Promise<FollowResult> {
  const target = userId.safeParse(rawTargetId);
  if (!target.success) return { ok: false, error: "notFound" };
  if (target.data === followerId) return { ok: false, error: "self" };
  const doctor = await findFollowable(target.data);
  const follower = await db.user.findUnique({
    where: { id: followerId },
    select: { id: true, name: true },
  });
  if (!doctor || !follower) return { ok: false, error: "notFound" };
  // Someone who blocked this member can't be followed by them; the answer is the same as for no profile.
  if (follow && (await isBlockedBy(doctor.id, followerId))) return { ok: false, error: "notFound" };
  const key = {
    followerId_followingId: { followerId, followingId: doctor.id },
  };
  if (!follow) {
    await db.userFollow.deleteMany({ where: key.followerId_followingId });
    return { ok: true, following: false };
  }
  const existing = await db.userFollow.findUnique({ where: key });
  if (existing) return { ok: true, following: true };
  try {
    await db.userFollow.create({ data: key.followerId_followingId });
  } catch (error) {
    // Two taps at once: the other request already saved the follow.
    if ((error as { code?: string }).code === "P2002") {
      return { ok: true, following: true };
    }
    throw error;
  }
  await createNotifications([
    {
      userId: doctor.id,
      kind: "doctor_talk",
      title: copy.people.notifyFollowTitle(follower.name),
      body: copy.people.notifyFollowBody,
      href: `${profilePath(doctor.id)}?tab=followers`,
    },
  ]);
  return { ok: true, following: true };
}

/**
 * A profile's followers or the doctors it follows, newest first, each with
 * whether the viewer follows them. Empty for someone without a profile.
 */
export async function listPeople(
  viewerId: string,
  rawId: unknown,
  list: "followers" | "following",
): Promise<PersonView[]> {
  const id = userId.safeParse(rawId);
  if (!id.success || !(await findDoctor(id.data))) return [];
  const person = {
    select: {
      ...personSelect,
      followers: { where: { followerId: viewerId }, select: { followerId: true } },
    },
  } as const;
  const rows =
    list === "followers"
      ? (
          await db.userFollow.findMany({
            where: { followingId: id.data },
            orderBy: { createdAt: "desc" },
            take: peopleLimit,
            select: { follower: person },
          })
        ).map((row) => row.follower)
      : (
          await db.userFollow.findMany({
            where: { followerId: id.data },
            orderBy: { createdAt: "desc" },
            take: peopleLimit,
            select: { following: person },
          })
        ).map((row) => row.following);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    isDoctor: isDoctorRow(row),
    followedByMe: row.followers.length > 0,
  }));
}

/** How many followers are told per database write. */
export const followerBatchSize = 500;

/**
 * Tells every follower of `authorId` about their new thread. Followers are
 * read in batches (by id, so memory stays small however many there are) and
 * each batch is saved in one write. A batch that fails is logged to the admin
 * error log and the next one still goes out. Never throws, so a failed
 * notification can't undo the post. Returns how many were saved.
 */
export async function notifyFollowersOfThread(
  authorId: string,
  threadId: number,
  title: string,
  batchSize: number = followerBatchSize,
  /** A restricted clinical case: only followers who may open it are told. */
  restricted = false,
): Promise<number> {
  const where = "notifyFollowersOfThread";
  let author: { name: string } | null;
  try {
    author = await db.user.findUnique({
      where: { id: authorId },
      select: { name: true },
    });
  } catch (error) {
    await logError(error, { where, userId: authorId, threadId, step: "author" });
    return 0;
  }
  if (!author) return 0;

  let sent = 0;
  let after: string | null = null;
  for (let batch = 1; ; batch++) {
    let followerIds: string[];
    try {
      const rows: { followerId: string }[] = await db.userFollow.findMany({
        where: { followingId: authorId, ...(after && { followerId: { gt: after } }) },
        orderBy: { followerId: "asc" },
        take: batchSize,
        select: { followerId: true },
      });
      followerIds = rows.map((row) => row.followerId);
    } catch (error) {
      // Can't tell where to go on from, so this is the end of the run.
      await logError(error, { where, userId: authorId, threadId, batch, step: "followers" });
      return sent;
    }
    if (followerIds.length === 0) return sent;
    after = followerIds[followerIds.length - 1]!;
    try {
      const recipients = restricted ? await filterRestrictedAuthorised(followerIds) : followerIds;
      sent += await createNotificationsOrThrow(
        recipients.map((userId) => ({
          userId,
          kind: "doctor_talk" as const,
          title: copy.people.notifyPostTitle(author.name),
          body: title,
          href: `/doctor-talk/${threadId}`,
        })),
      );
    } catch (error) {
      await logError(error, {
        where,
        userId: authorId,
        threadId,
        batch,
        followers: followerIds.length,
      });
    }
    if (followerIds.length < batchSize) return sent;
  }
}
