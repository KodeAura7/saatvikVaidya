import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { threads as copy } from "@/content/threads";
import { isLatinTerm, normaliseTerm } from "@/lib/search-text";
import {
  maxTagsPerThread,
  tagSearchLimit,
  tagSearchMax,
  type TagMatch,
  type TagView,
} from "@/lib/tags";
import { logAdminAction } from "@/server/admin/audit";
import { db } from "@/server/db";

// The Dr. Talk tag library. One row per tag (one id), however many internal
// groups it is in; aliases (Harad, हरड़ and हरीतकी for Haritaki) lead to the
// one tag and are never a second tag. A talk has at most three tags, chosen
// by the author from the library; the text of a post never creates a tag.
// A merged tag stays as an inactive row pointing at its target, so old links
// and ids keep working. Groups are for administrators only.

/** Follows merges to the tag now in use; null if the id is unknown or ends on an inactive tag. */
export async function resolveTag(id: number): Promise<TagView | null> {
  let current = id;
  for (let hops = 0; hops < 10; hops += 1) {
    const tag = await db.tag.findUnique({
      where: { id: current },
      select: { id: true, name: true, active: true, mergedIntoId: true },
    });
    if (!tag) return null;
    if (tag.mergedIntoId !== null) {
      current = tag.mergedIntoId;
      continue;
    }
    return tag.active ? { id: tag.id, name: tag.name } : null;
  }
  return null;
}

/** Tags a post shows, in the order the author chose them. */
export const threadTagSelect = {
  orderBy: { position: "asc" },
  where: { tag: { active: true } },
  select: { tag: { select: { id: true, name: true } } },
} as const satisfies Prisma.Thread$tagsArgs;

/**
 * Library tags whose name or an alias contains the typed text, best first
 * (exact name or alias, then names that start with it). Nothing for text under
 * two characters. A search that finds nothing is counted in aggregate
 * (see recordTagMiss), with no account attached.
 */
export async function searchTags(
  text: string,
  { exclude = [], limit = tagSearchLimit, record = true }: { exclude?: number[]; limit?: number; record?: boolean } = {},
): Promise<TagMatch[]> {
  const q = normaliseTerm(text).slice(0, tagSearchMax);
  if ([...q].length < 2) return [];
  const rows = await db.tag.findMany({
    where: {
      active: true,
      ...(exclude.length > 0 && { id: { notIn: exclude } }),
      OR: [{ name: { contains: q } }, { aliases: { some: { alias: { contains: q } } } }],
    },
    select: { id: true, name: true, aliases: { select: { alias: true } } },
    take: 200,
  });
  const matches = rows
    .map((row) => {
      const name = normaliseTerm(row.name);
      const alias = row.aliases.find((a) => normaliseTerm(a.alias).includes(q))?.alias ?? null;
      const exactAlias = row.aliases.some((a) => normaliseTerm(a.alias) === q);
      const rank = name === q || exactAlias ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : 3;
      return { id: row.id, name: row.name, matchedAlias: name.includes(q) ? null : alias, rank };
    })
    .sort((a, b) => a.rank - b.rank || a.name.length - b.name.length || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ id, name, matchedAlias }) => ({ id, name, matchedAlias }));
  if (matches.length === 0 && record && exclude.length === 0) await recordTagMiss(q);
  return matches;
}

/** Counts one unmatched search (normalised words only; no account, no time per person). Never throws. */
export async function recordTagMiss(term: string): Promise<void> {
  const clean = normaliseTerm(term).slice(0, 120);
  if ([...clean].length < 3) return;
  try {
    await db.tagMiss.upsert({
      where: { term: clean },
      create: { term: clean },
      update: { count: { increment: 1 }, lastSeenAt: new Date() },
    });
  } catch {
    // A lost count is not worth failing a search for.
  }
}

/** Escapes text for use inside a regular expression. */
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Up to three tags the text points to (a tag's name or alias appears in it as a
 * whole word), never ones already chosen. Only suggestions: the author picks.
 */
export async function suggestTags(text: string, exclude: number[] = []): Promise<TagView[]> {
  const haystack = ` ${normaliseTerm(text).slice(0, 6000)} `;
  if (haystack.trim().length < 3) return [];
  const rows = await db.tag.findMany({
    where: { active: true, ...(exclude.length > 0 && { id: { notIn: exclude } }) },
    select: { id: true, name: true, aliases: { select: { alias: true } } },
  });
  const found: { id: number; name: string; at: number; length: number }[] = [];
  for (const row of rows) {
    let best: { at: number; length: number } | null = null;
    for (const label of [row.name, ...row.aliases.map((a) => a.alias)]) {
      const term = normaliseTerm(label);
      if ([...term].length < 3) continue;
      const at = isLatinTerm(term)
        ? haystack.search(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(term)}(?![\\p{L}\\p{N}])`, "u"))
        : haystack.indexOf(term);
      if (at >= 0 && (!best || term.length > best.length)) best = { at, length: term.length };
    }
    if (best) found.push({ id: row.id, name: row.name, ...best });
  }
  // The longest (most specific) matches first, then the earliest in the text.
  return found
    .sort((a, b) => b.length - a.length || a.at - b.at)
    .slice(0, maxTagsPerThread)
    .map(({ id, name }) => ({ id, name }));
}

export type TagIdsResult = { ok: true; tags: TagView[] } | { ok: false; error: string };

const tagIdList = z.array(z.coerce.number().int().positive());

/**
 * Checks the tag ids a post came with: at most three, each a real, active
 * library tag (an id of a merged tag leads to the tag it was merged into), and
 * no tag twice (not even by two ids that lead to the same tag). Returns the
 * tags in the author's order.
 */
export async function validateTagIds(input: unknown): Promise<TagIdsResult> {
  if (input === undefined || input === null) return { ok: true, tags: [] };
  const parsed = tagIdList.safeParse(input);
  if (!parsed.success) return { ok: false, error: copy.tags.errors.unknown };
  if (parsed.data.length > maxTagsPerThread) return { ok: false, error: copy.tags.errors.tooMany };
  const tags: TagView[] = [];
  for (const id of parsed.data) {
    const tag = await resolveTag(id);
    if (!tag) return { ok: false, error: copy.tags.errors.unknown };
    if (tags.some((chosen) => chosen.id === tag.id)) return { ok: false, error: copy.tags.errors.duplicate };
    tags.push(tag);
  }
  return { ok: true, tags };
}

// Admin: add, rename, merge, deactivate. Every change is logged.

export type TagAdminRow = {
  id: number;
  name: string;
  active: boolean;
  mergedInto: string | null;
  aliases: string[];
  groups: string[];
  postCount: number;
};

const nameSchema = z.string().trim().min(2, copy.tags.admin.nameError).max(120, copy.tags.admin.nameError);

export type TagAdminResult = { ok: true; id: number } | { ok: false; error: string };

/** Tags for the admin table, filtered by a name or alias, with groups (admin-only headings) and how many posts use each. */
export async function listTagsForAdmin(
  search: string,
  { activeOnly = false, take = 100 }: { activeOnly?: boolean; take?: number } = {},
): Promise<{ total: number; rows: TagAdminRow[] }> {
  const q = normaliseTerm(search);
  const where: Prisma.TagWhereInput = {
    ...(activeOnly && { active: true }),
    ...(q && { OR: [{ name: { contains: q } }, { aliases: { some: { alias: { contains: q } } } }] }),
  };
  const [total, rows] = await Promise.all([
    db.tag.count({ where }),
    db.tag.findMany({
      where,
      orderBy: [{ name: "asc" }],
      take,
      select: {
        id: true,
        name: true,
        active: true,
        mergedInto: { select: { name: true } },
        aliases: { select: { alias: true }, orderBy: { alias: "asc" } },
        groups: { select: { group: { select: { name: true, sortOrder: true } } } },
        _count: { select: { threads: true } },
      },
    }),
  ]);
  return {
    total,
    rows: rows.map((row) => ({
      id: row.id,
      name: row.name,
      active: row.active,
      mergedInto: row.mergedInto?.name ?? null,
      aliases: row.aliases.map((a) => a.alias),
      groups: row.groups.sort((a, b) => a.group.sortOrder - b.group.sortOrder).map((g) => g.group.name),
      postCount: row._count.threads,
    })),
  };
}

/** The 20 internal groups, for the admin's "add to groups" choice. */
export const listTagGroups = () =>
  db.tagGroup.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, key: true, name: true } });

/** True if the text is already a tag's name or any alias. */
async function labelTaken(label: string, exceptTagId?: number): Promise<boolean> {
  const [tag, alias] = await Promise.all([
    db.tag.findFirst({ where: { name: label, ...(exceptTagId && { id: { not: exceptTagId } }) }, select: { id: true } }),
    db.tagAlias.findFirst({ where: { alias: label }, select: { id: true } }),
  ]);
  return Boolean(tag ?? alias);
}

/** Adds a tag (one new id) to the library, in the chosen groups, with optional aliases. */
export async function addTag(
  actorId: string,
  input: { name: string; groupIds?: number[]; aliases?: string[] },
): Promise<TagAdminResult> {
  const name = nameSchema.safeParse(input.name);
  if (!name.success) return { ok: false, error: copy.tags.admin.nameError };
  const aliases = [...new Set((input.aliases ?? []).map((a) => a.trim().normalize("NFC")).filter(Boolean))];
  if (await labelTaken(name.data)) return { ok: false, error: copy.tags.admin.taken };
  for (const alias of aliases) {
    if (alias.toLowerCase() === name.data.toLowerCase() || (await labelTaken(alias))) {
      return { ok: false, error: copy.tags.admin.aliasTaken(alias) };
    }
  }
  const groups = await db.tagGroup.findMany({ where: { id: { in: input.groupIds ?? [] } }, select: { id: true } });
  const id = await db.$transaction(async (tx) => {
    const tag = await tx.tag.create({
      data: {
        name: name.data,
        aliases: { create: aliases.map((alias) => ({ alias })) },
        groups: { create: groups.map((group) => ({ groupId: group.id })) },
      },
      select: { id: true },
    });
    await logAdminAction(tx, { actorId, action: "tag.create", resource: "Tag", resourceId: tag.id, note: `Added tag "${name.data}"` });
    return tag.id;
  });
  return { ok: true, id };
}

/**
 * Renames a tag. Its id stays, so every post keeps it; the old name becomes an
 * alias so searches by the old name still find it.
 */
export async function renameTag(actorId: string, tagId: number, rawName: string): Promise<TagAdminResult> {
  const name = nameSchema.safeParse(rawName);
  if (!name.success) return { ok: false, error: copy.tags.admin.nameError };
  const tag = await db.tag.findUnique({ where: { id: tagId }, select: { id: true, name: true } });
  if (!tag) return { ok: false, error: copy.tags.admin.missing };
  if (tag.name === name.data) return { ok: true, id: tag.id };
  // An alias of this very tag may become its name; any other use is taken.
  const own = await db.tagAlias.findFirst({ where: { tagId, alias: name.data }, select: { id: true } });
  if (!own && (await labelTaken(name.data, tagId))) return { ok: false, error: copy.tags.admin.taken };
  await db.$transaction(async (tx) => {
    if (own) await tx.tagAlias.delete({ where: { id: own.id } });
    // The rename must happen first so the old name is free to become an alias.
    await tx.tag.update({ where: { id: tagId }, data: { name: name.data } });
    await tx.tagAlias.create({ data: { tagId, alias: tag.name } });
    await logAdminAction(tx, { actorId, action: "tag.rename", resource: "Tag", resourceId: tagId, changes: { name: { from: tag.name, to: name.data } } });
  });
  return { ok: true, id: tagId };
}

/**
 * Merges `sourceId` into `targetId`: the posts, aliases and groups move to the
 * target, the source's name becomes an alias, and the source stays as an
 * inactive row that points at the target (so its id and links still lead there).
 */
export async function mergeTags(actorId: string, sourceId: number, targetId: number): Promise<TagAdminResult> {
  if (sourceId === targetId) return { ok: false, error: copy.tags.admin.mergeSame };
  const [source, target] = await Promise.all([
    db.tag.findUnique({ where: { id: sourceId }, select: { id: true, name: true, active: true, mergedIntoId: true } }),
    db.tag.findUnique({ where: { id: targetId }, select: { id: true, name: true, active: true, mergedIntoId: true } }),
  ]);
  if (!source || !target || source.mergedIntoId !== null) return { ok: false, error: copy.tags.admin.missing };
  if (target.mergedIntoId !== null || !target.active) return { ok: false, error: copy.tags.admin.mergeTarget };
  await db.$transaction(async (tx) => {
    // Posts that already carry the target keep one tag, not two.
    const both = await tx.threadTag.findMany({ where: { tagId: targetId }, select: { threadId: true } });
    await tx.threadTag.deleteMany({ where: { tagId: sourceId, threadId: { in: both.map((row) => row.threadId) } } });
    await tx.threadTag.updateMany({ where: { tagId: sourceId }, data: { tagId: targetId } });
    await tx.tagAlias.updateMany({ where: { tagId: sourceId }, data: { tagId: targetId } });
    const memberOf = await tx.tagGroupMember.findMany({ where: { tagId: targetId }, select: { groupId: true } });
    await tx.tagGroupMember.deleteMany({ where: { tagId: sourceId, groupId: { in: memberOf.map((row) => row.groupId) } } });
    await tx.tagGroupMember.updateMany({ where: { tagId: sourceId }, data: { tagId: targetId } });
    // Tags that were merged into the source now lead straight to the target.
    await tx.tag.updateMany({ where: { mergedIntoId: sourceId }, data: { mergedIntoId: targetId } });
    // The source's name is an alias of the target; the source is retired. Its
    // own name is freed first (names are unique), by renaming it aside.
    await tx.tag.update({ where: { id: sourceId }, data: { name: `${source.name} (merged ${source.id})`, active: false, mergedIntoId: targetId } });
    await tx.tagAlias.create({ data: { tagId: targetId, alias: source.name } });
    await logAdminAction(tx, { actorId, action: "tag.merge", resource: "Tag", resourceId: sourceId, note: `Merged "${source.name}" into "${target.name}"` });
  });
  return { ok: true, id: targetId };
}

/** Deactivates a tag (hidden from search and the composer; posts keep their link to it, shown no more) or brings it back. */
export async function setTagActive(actorId: string, tagId: number, active: boolean): Promise<TagAdminResult> {
  const tag = await db.tag.findUnique({ where: { id: tagId }, select: { id: true, name: true, mergedIntoId: true } });
  if (!tag || tag.mergedIntoId !== null) return { ok: false, error: copy.tags.admin.missing };
  await db.$transaction(async (tx) => {
    await tx.tag.update({ where: { id: tagId }, data: { active } });
    await logAdminAction(tx, { actorId, action: active ? "tag.activate" : "tag.deactivate", resource: "Tag", resourceId: tagId, note: `"${tag.name}"` });
  });
  return { ok: true, id: tagId };
}

/** Adds an equivalent spelling to a tag. */
export async function addTagAlias(actorId: string, tagId: number, rawAlias: string): Promise<TagAdminResult> {
  const alias = rawAlias.trim().normalize("NFC");
  if ([...alias].length < 2 || [...alias].length > 160) return { ok: false, error: copy.tags.admin.nameError };
  const tag = await db.tag.findUnique({ where: { id: tagId }, select: { id: true, name: true } });
  if (!tag) return { ok: false, error: copy.tags.admin.missing };
  if (await labelTaken(alias)) return { ok: false, error: copy.tags.admin.aliasTaken(alias) };
  await db.$transaction(async (tx) => {
    await tx.tagAlias.create({ data: { tagId, alias } });
    await logAdminAction(tx, { actorId, action: "tag.alias", resource: "Tag", resourceId: tagId, note: `Alias "${alias}" for "${tag.name}"` });
  });
  return { ok: true, id: tagId };
}

/** The most frequent searches that found no tag, in aggregate: the words and counts only. */
export async function listTagMisses(take = 30): Promise<{ term: string; count: number; lastSeenAt: Date }[]> {
  return db.tagMiss.findMany({ orderBy: [{ count: "desc" }, { lastSeenAt: "desc" }], take, select: { term: true, count: true, lastSeenAt: true } });
}

/** Clears one counted search (the admin dealt with it: added the tag or ignored it). */
export async function dismissTagMiss(term: string): Promise<void> {
  await db.tagMiss.deleteMany({ where: { term: normaliseTerm(term) } });
}
