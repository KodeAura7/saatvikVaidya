import type { Prisma } from "@/generated/prisma/client";
import { normaliseTerm } from "@/lib/search-text";
import { searchAliasSeed, tagAliasSeed } from "./tag-aliases";
import { tagGroupSeed } from "./tag-library";

type Tx = Prisma.TransactionClient;

/** The tag names of one group, split from the spec's comma-separated list. */
export const tagNamesOf = (list: string): string[] =>
  list.split(", ").map((name) => name.trim()).filter(Boolean);

/** All distinct tag names of the library, in the spec's order. */
export function libraryTagNames(): string[] {
  const seen = new Map<string, string>();
  for (const group of tagGroupSeed) {
    for (const name of tagNamesOf(group.tags)) {
      const key = name.toLowerCase();
      if (!seen.has(key)) seen.set(key, name);
    }
  }
  return [...seen.values()];
}

/**
 * Adds what is missing: the 20 groups, the 457 tags (one row each, however
 * many groups they are in), their aliases, and the search word groups.
 * Never changes or removes an existing row, so admin edits (renames, merges,
 * deactivated tags) survive a re-seed.
 */
export async function seedTagLibrary(tx: Tx): Promise<void> {
  if ((await tx.tag.count()) === 0) {
    await tx.tag.createMany({
      data: libraryTagNames().map((name) => ({ name })),
      skipDuplicates: true,
    });
  }
  const tags = new Map((await tx.tag.findMany({ select: { id: true, name: true } })).map((t) => [t.name.toLowerCase(), t.id]));

  for (const [index, group] of tagGroupSeed.entries()) {
    const row = await tx.tagGroup.upsert({
      where: { key: group.key },
      create: { key: group.key, name: group.name, sortOrder: (index + 1) * 10 },
      update: {},
    });
    const existing = await tx.tagGroupMember.count({ where: { groupId: row.id } });
    if (existing > 0) continue;
    const members = tagNamesOf(group.tags).flatMap((name) => {
      const tagId = tags.get(name.toLowerCase());
      return tagId ? [{ tagId, groupId: row.id }] : [];
    });
    await tx.tagGroupMember.createMany({ data: members, skipDuplicates: true });
  }

  const taken = new Set((await tx.tagAlias.findMany({ select: { alias: true } })).map((a) => a.alias.toLowerCase()));
  for (const [name, aliases] of Object.entries(tagAliasSeed)) {
    const tagId = tags.get(name.toLowerCase());
    if (!tagId) continue;
    const data = aliases
      .map((alias) => alias.normalize("NFC"))
      // An alias is never another tag's name, and belongs to one tag only.
      .filter((alias) => !tags.has(alias.toLowerCase()) && !taken.has(alias.toLowerCase()))
      .map((alias) => {
        taken.add(alias.toLowerCase());
        return { tagId, alias };
      });
    if (data.length > 0) await tx.tagAlias.createMany({ data, skipDuplicates: true });
  }

  const variants = new Set((await tx.searchAlias.findMany({ select: { variant: true } })).map((a) => a.variant));
  const rows: { variant: string; canonical: string }[] = [];
  for (const group of searchAliasSeed) {
    const canonical = normaliseTerm(group[0]!);
    for (const word of group) {
      const variant = normaliseTerm(word);
      if (variants.has(variant)) continue;
      variants.add(variant);
      rows.push({ variant, canonical });
    }
  }
  if (rows.length > 0) await tx.searchAlias.createMany({ data: rows, skipDuplicates: true });
}
