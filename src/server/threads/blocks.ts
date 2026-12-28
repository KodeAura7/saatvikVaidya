import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { memberThreadWhere } from "@/server/threads/access";

// Block, Mute and Not Interested (B10), all private to the member who chose them.
//
// - Block: the blocked member's talks and comments disappear for the blocker;
//   the blocked member cannot reply to the blocker's talks or comments, or
//   follow them. Blocking also ends follows both ways. The blocked member is
//   never told: the only thing they meet is the same generic refusal as any
//   other "you can't reply here".
// - Mute: the author's talks leave the muter's feeds. Nobody is told.
// - Not interested: one talk leaves the feed and weighs down similar talks in
//   For You (see readRankProfile).
// Each is undone from "Blocked and muted" under /account.

export type BlockResult =
  | { ok: true }
  | { ok: false; error: "notFound" | "self" };

async function otherMember(userId: string, targetId: string): Promise<BlockResult | null> {
  if (targetId === userId) return { ok: false, error: "self" };
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true } });
  return target ? null : { ok: false, error: "notFound" };
}

/** Blocks (or unblocks) a member. Blocking ends follows between the two. */
export async function setBlock(userId: string, targetId: string, block: boolean): Promise<BlockResult> {
  if (!block) {
    await db.userBlock.deleteMany({ where: { blockerId: userId, blockedId: targetId } });
    return { ok: true };
  }
  const refused = await otherMember(userId, targetId);
  if (refused) return refused;
  await db.$transaction([
    db.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: targetId } },
      create: { blockerId: userId, blockedId: targetId },
      update: {},
    }),
    db.userFollow.deleteMany({
      where: {
        OR: [
          { followerId: userId, followingId: targetId },
          { followerId: targetId, followingId: userId },
        ],
      },
    }),
  ]);
  return { ok: true };
}

/** Mutes (or unmutes) a member's talks in the feeds. */
export async function setMute(userId: string, targetId: string, mute: boolean): Promise<BlockResult> {
  if (!mute) {
    await db.userMute.deleteMany({ where: { muterId: userId, mutedId: targetId } });
    return { ok: true };
  }
  const refused = await otherMember(userId, targetId);
  if (refused) return refused;
  await db.userMute.upsert({
    where: { muterId_mutedId: { muterId: userId, mutedId: targetId } },
    create: { muterId: userId, mutedId: targetId },
    update: {},
  });
  return { ok: true };
}

/** "Not interested" in one talk the member may open (or undo it). */
export async function setNotInterested(
  userId: string,
  threadId: number,
  notInterested: boolean,
): Promise<{ ok: true } | { ok: false; error: "notFound" }> {
  if (!notInterested) {
    await db.threadNotInterested.deleteMany({ where: { threadId, userId } });
    return { ok: true };
  }
  const thread = await db.thread.findFirst({
    where: { id: threadId, ...(await memberThreadWhere(userId)) },
    select: { id: true },
  });
  if (!thread) return { ok: false, error: "notFound" };
  await db.threadNotInterested.upsert({
    where: { threadId_userId: { threadId, userId } },
    create: { threadId, userId },
    update: {},
  });
  return { ok: true };
}

/** Has `blockerId` blocked `memberId`? (Used to refuse a reply or a follow.) */
export async function isBlockedBy(blockerId: string, memberId: string): Promise<boolean> {
  return (
    (await db.userBlock.count({ where: { blockerId, blockedId: memberId } })) > 0
  );
}

/** Ids this member blocked. */
export async function blockedIdsOf(userId: string): Promise<string[]> {
  const rows = await db.userBlock.findMany({ where: { blockerId: userId }, select: { blockedId: true } });
  return rows.map((row) => row.blockedId);
}

/**
 * Feed conditions of what this member chose not to see: blocked authors
 * always; muted authors and "not interested" talks in feeds (not on the
 * author's own profile page).
 */
export function feedPrivacyConditions(
  viewerId: string,
  options: { profile: boolean },
): Prisma.ThreadWhereInput[] {
  const conditions: Prisma.ThreadWhereInput[] = [
    { author: { blockedBy: { none: { blockerId: viewerId } } } },
  ];
  if (!options.profile) {
    conditions.push(
      { author: { mutedBy: { none: { muterId: viewerId } } } },
      { notInterested: { none: { userId: viewerId } } },
    );
  }
  return conditions;
}

export type BlockedMutedList = {
  blocked: { id: string; name: string }[];
  muted: { id: string; name: string }[];
  notInterested: { id: number; title: string }[];
};

/** The "Blocked and muted" list under /account: names only. */
export async function listBlockedAndMuted(userId: string): Promise<BlockedMutedList> {
  const [blocks, mutes, hidden] = await Promise.all([
    db.userBlock.findMany({
      where: { blockerId: userId },
      orderBy: { createdAt: "desc" },
      select: { blocked: { select: { id: true, name: true } } },
    }),
    db.userMute.findMany({
      where: { muterId: userId },
      orderBy: { createdAt: "desc" },
      select: { muted: { select: { id: true, name: true } } },
    }),
    // A restricted case's title is shown only while the member may still open it.
    db.threadNotInterested.findMany({
      where: { userId, thread: await memberThreadWhere(userId) },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { thread: { select: { id: true, title: true } } },
    }),
  ]);
  return {
    blocked: blocks.map((row) => row.blocked),
    muted: mutes.map((row) => row.muted),
    notInterested: hidden.map((row) => row.thread),
  };
}
