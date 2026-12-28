import "server-only";
import { z } from "zod";
import { collectionLimits } from "@/lib/talk-feed";
import { db } from "@/server/db";
import { memberThreadWhere } from "@/server/threads/access";

// Saved collections (B8): a member files saved talks into named collections.
// Private to the member. A save is in at most one collection; deleting a
// collection keeps the saves (they become "not filed"). Every call checks the
// collection and the save belong to the session's user.

const nameSchema = z.string().trim().min(1).max(collectionLimits.name);

export type CollectionView = { id: number; name: string; count: number };

export type CollectionOverview = {
  collections: CollectionView[];
  /** Every saved talk. */
  total: number;
  /** Saved talks not filed in any collection. */
  unfiled: number;
};

export type CollectionResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "exists" | "limit" | "notFound" };

/** The member's collections with how many saved talks each holds. */
export async function readCollections(userId: string): Promise<CollectionOverview> {
  // Saved restricted clinical cases count only while the member may still open them.
  const thread = await memberThreadWhere(userId);
  const [rows, total, unfiled] = await Promise.all([
    db.savedCollection.findMany({
      where: { userId },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true, _count: { select: { saves: { where: { thread } } } } },
    }),
    db.threadSave.count({ where: { userId, thread } }),
    db.threadSave.count({ where: { userId, collectionId: null, thread } }),
  ]);
  return {
    collections: rows.map((row) => ({ id: row.id, name: row.name, count: row._count.saves })),
    total,
    unfiled,
  };
}

/** Makes a collection. Names are unique per member (ignoring case). */
export async function createCollection(
  userId: string,
  rawName: unknown,
): Promise<CollectionResult & { id?: number }> {
  const name = nameSchema.safeParse(rawName);
  if (!name.success) return { ok: false, error: "invalid" };
  const existing = await db.savedCollection.findMany({
    where: { userId },
    select: { name: true },
  });
  if (existing.length >= collectionLimits.perMember) return { ok: false, error: "limit" };
  if (existing.some((row) => row.name.toLowerCase() === name.data.toLowerCase())) {
    return { ok: false, error: "exists" };
  }
  try {
    const made = await db.savedCollection.create({
      data: { userId, name: name.data },
      select: { id: true },
    });
    return { ok: true, id: made.id };
  } catch (error) {
    // Two taps at once: the other request made it.
    if ((error as { code?: string }).code === "P2002") return { ok: false, error: "exists" };
    throw error;
  }
}

/** Renames one of the member's collections. */
export async function renameCollection(
  userId: string,
  collectionId: number,
  rawName: unknown,
): Promise<CollectionResult> {
  const name = nameSchema.safeParse(rawName);
  if (!name.success) return { ok: false, error: "invalid" };
  const mine = await db.savedCollection.findFirst({
    where: { id: collectionId, userId },
    select: { id: true },
  });
  if (!mine) return { ok: false, error: "notFound" };
  const clash = await db.savedCollection.findMany({
    where: { userId, id: { not: collectionId } },
    select: { name: true },
  });
  if (clash.some((row) => row.name.toLowerCase() === name.data.toLowerCase())) {
    return { ok: false, error: "exists" };
  }
  await db.savedCollection.update({ where: { id: collectionId }, data: { name: name.data } });
  return { ok: true };
}

/** Deletes one of the member's collections; its saves stay saved, not filed. */
export async function deleteCollection(userId: string, collectionId: number): Promise<CollectionResult> {
  const result = await db.savedCollection.deleteMany({ where: { id: collectionId, userId } });
  return result.count > 0 ? { ok: true } : { ok: false, error: "notFound" };
}

/**
 * Files a saved talk in one of the member's collections, or takes it out of
 * its collection (`collectionId` null). The talk must be one the member saved.
 */
export async function moveSave(
  userId: string,
  threadId: number,
  collectionId: number | null,
): Promise<CollectionResult> {
  if (collectionId !== null) {
    const mine = await db.savedCollection.findFirst({
      where: { id: collectionId, userId },
      select: { id: true },
    });
    if (!mine) return { ok: false, error: "notFound" };
  }
  const updated = await db.threadSave.updateMany({
    where: { threadId, userId, thread: await memberThreadWhere(userId) },
    data: { collectionId },
  });
  return updated.count > 0 ? { ok: true } : { ok: false, error: "notFound" };
}
