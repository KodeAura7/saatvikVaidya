import "server-only";
import { z } from "zod";
import type { ThreadAuthor } from "@/lib/threads";
import { db } from "@/server/db";
import { publicThreadWhere, toAuthor } from "@/server/threads/threads";

// Followed topics (B8): a member follows a Dr. Talk topic (a thread
// category), and its posts join the "Following" tab and raise those posts in
// "For You". Following individual tags is deferred. The member is always the
// session's user, never a form value.

const topicKey = z.string().trim().min(1).max(64);

export type TopicFollowResult = { ok: true; following: boolean } | { ok: false; error: "notFound" };

/** Follows the active topic, or stops following it. Doing either twice changes nothing. */
export async function setTopicFollow(
  userId: string,
  rawKey: unknown,
  follow: boolean,
): Promise<TopicFollowResult> {
  const key = topicKey.safeParse(rawKey);
  if (!key.success) return { ok: false, error: "notFound" };
  const category = await db.threadCategory.findFirst({
    where: { key: key.data, active: true },
    select: { id: true },
  });
  if (!category) return { ok: false, error: "notFound" };
  if (!follow) {
    await db.threadTopicFollow.deleteMany({ where: { userId, categoryId: category.id } });
    return { ok: true, following: false };
  }
  await db.threadTopicFollow.upsert({
    where: { userId_categoryId: { userId, categoryId: category.id } },
    create: { userId, categoryId: category.id },
    update: {},
  });
  return { ok: true, following: true };
}

/** Keys of the active topics this member follows. */
export async function listFollowedTopicKeys(userId: string): Promise<string[]> {
  const rows = await db.threadTopicFollow.findMany({
    where: { userId, category: { active: true } },
    select: { category: { select: { key: true } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => row.category.key);
}

export type FollowSuggestions = {
  accounts: ThreadAuthor[];
  topics: { key: string; name: string }[];
};

/** How many accounts the empty Following tab suggests. */
export const suggestedAccountLimit = 5;

/**
 * What the Following tab offers a member who follows no account and no
 * topic: the topics, and the most active followable accounts of the last
 * 90 days (verified professionals and the official account). Null once the
 * member follows anything.
 */
export async function readFollowSuggestions(userId: string): Promise<FollowSuggestions | null> {
  const [accounts, topics] = await Promise.all([
    db.userFollow.count({ where: { followerId: userId } }),
    db.threadTopicFollow.count({ where: { userId, category: { active: true } } }),
  ]);
  if (accounts > 0 || topics > 0) return null;
  const since = new Date(Date.now() - 90 * 24 * 3600_000);
  const active = await db.thread.groupBy({
    by: ["authorId"],
    where: { ...publicThreadWhere, createdAt: { gte: since }, authorId: { not: userId } },
    _count: { id: true },
    orderBy: [{ _count: { id: "desc" } }, { authorId: "asc" }],
    take: 30,
  });
  const people = active.length
    ? await db.user.findMany({
        where: { id: { in: active.map((row) => row.authorId) } },
        select: {
          id: true,
          name: true,
          verificationStatus: true,
          role: true,
          userType: { select: { key: true } },
          professionalProfile: { select: { designation: true, draft: true } },
        },
      })
    : [];
  const byId = new Map(people.map((person) => [person.id, person]));
  const suggested = active
    .flatMap((row) => {
      const person = byId.get(row.authorId);
      return person ? [toAuthor(person)] : [];
    })
    .filter((author) => author.followable)
    .slice(0, suggestedAccountLimit);
  const categories = await db.threadCategory.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { key: true, name: true },
  });
  return { accounts: suggested, topics: categories };
}
