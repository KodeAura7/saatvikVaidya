import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { isLatinTerm, normaliseTerm, searchWordsOf } from "@/lib/search-text";
import { threadSearchMax } from "@/lib/threads";
import { db } from "@/server/db";

// Dr. Talk search. A search matches a post's title and text, and the names and
// aliases of its tags, whether or not it has tags. Hindi, English, Sanskrit
// and Hinglish spellings lead to each other through the SearchAlias table
// (bukhar, jwara and fever) and the tag aliases (Harad, हरड़, हरीतकी and
// Haritaki). Exact matches (the whole search in the title, or a tag that is
// exactly the search) are listed first. Callers add the published-only
// condition; this module only builds the "matches the words" part.

/** Longest list of matches the full-text index hands back for one search. */
const searchMatchLimit = 2000;

/** At most this many words of one search are used. */
const maxSearchWords = 6;

/** How many spellings one word may expand to (a safety cap). */
const maxVariants = 40;

export type WordExpansion = {
  /** The word itself and every spelling that stands for it (normalised). */
  variants: string[];
  /** Active tags whose name or alias is one of the spellings exactly. */
  tagIds: number[];
};

/** The spellings and tags a typed word stands for. */
export async function expandWord(word: string): Promise<WordExpansion> {
  const w = normaliseTerm(word);
  const variants = new Set<string>([w]);
  const rows = await db.searchAlias.findMany({
    where: { OR: [{ variant: w }, { canonical: w }] },
    select: { canonical: true },
  });
  const canonicals = [...new Set(rows.map((row) => row.canonical))];
  if (canonicals.length > 0) {
    const group = await db.searchAlias.findMany({
      where: { canonical: { in: canonicals } },
      select: { variant: true, canonical: true },
    });
    for (const row of group) {
      variants.add(row.variant);
      variants.add(row.canonical);
    }
  }
  const names = [...variants].slice(0, maxVariants);
  const tags = await db.tag.findMany({
    where: {
      active: true,
      OR: [{ name: { in: names } }, { aliases: { some: { alias: { in: names } } } }],
    },
    select: { id: true, name: true, aliases: { select: { alias: true } } },
    take: 20,
  });
  for (const tag of tags) {
    variants.add(normaliseTerm(tag.name));
    for (const alias of tag.aliases) variants.add(normaliseTerm(alias.alias));
  }
  return { variants: [...variants].slice(0, maxVariants), tagIds: tags.map((tag) => tag.id) };
}

/** A full-text boolean term for one spelling: a word-start for one word, a phrase for several. */
function fulltextTerm(variant: string): string | null {
  const words = variant.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (words.length === 0) return null;
  return words.length === 1 ? `${words[0]}*` : `"${words.join(" ")}"`;
}

/** The condition one typed word makes: in the title or text under any of its spellings, or on a tag. */
async function wordWhere(
  word: string,
  extra?: (word: string) => Prisma.ThreadWhereInput[],
): Promise<Prisma.ThreadWhereInput> {
  const { variants, tagIds } = await expandWord(word);
  const conditions: Prisma.ThreadWhereInput[] = [];
  // Latin spellings of three letters or more use the full-text index (as a
  // word beginning); everything else (Devanagari, one or two letters) is a
  // substring match, in the title only for short Latin words as before.
  const indexed = variants.filter((v) => isLatinTerm(v) && [...v.replace(/[^\p{L}\p{N}]/gu, "")].length >= 3);
  const substring = variants.filter((v) => !indexed.includes(v));
  for (const variant of substring) {
    conditions.push({ title: { contains: variant } });
    if (!isLatinTerm(variant)) conditions.push({ body: { contains: variant } });
  }
  const terms = indexed.map(fulltextTerm).filter((term): term is string => term !== null);
  if (terms.length > 0) {
    const query = `+(${terms.join(" ")})`;
    const matches = await db.$queryRaw<{ id: number }[]>`
      SELECT id FROM Thread
      WHERE MATCH(title, body) AGAINST (${query} IN BOOLEAN MODE)
      ORDER BY id DESC LIMIT ${searchMatchLimit}`;
    conditions.push({ id: { in: matches.map((match) => match.id) } });
  }
  const own = normaliseTerm(word);
  if ([...own].length >= 3) {
    conditions.push({
      tags: {
        some: {
          tag: {
            active: true,
            OR: [{ name: { contains: own } }, { aliases: { some: { alias: { contains: own } } } }],
          },
        },
      },
    });
  }
  if (tagIds.length > 0) conditions.push({ tags: { some: { tagId: { in: tagIds } } } });
  if (extra) conditions.push(...extra(own));
  return { OR: conditions };
}

export type ThreadSearchConditions = {
  /** Every typed word is found (in the title, text or a tag, under any spelling). */
  where: Prisma.ThreadWhereInput;
  /** The best matches: the whole search is in the title, or a tag is exactly the search. */
  exact: Prisma.ThreadWhereInput;
};

/** The conditions for a search text, or null if it has no words. */
export async function threadSearchConditions(
  search: string,
  /** More places a word may be found in (the site search adds the author and topic names). */
  extra?: (word: string) => Prisma.ThreadWhereInput[],
): Promise<ThreadSearchConditions | null> {
  const text = search.slice(0, threadSearchMax);
  const words = searchWordsOf(text).slice(0, maxSearchWords);
  if (words.length === 0) {
    // Only punctuation: look for it as typed (it finds nothing, as before) rather than matching every talk.
    const typed = text.trim();
    if (!typed) return null;
    return { where: { title: { contains: typed } }, exact: { title: { contains: typed } } };
  }
  const parts = await Promise.all(words.map((word) => wordWhere(word, extra)));
  const phrase = normaliseTerm(text);
  // The whole search, or (for one word) any of its spellings, as the title.
  const phrases = words.length === 1 ? (await expandWord(words[0]!)).variants : [phrase];
  const exactTags = words.length === 1 ? (await expandWord(words[0]!)).tagIds : (await exactTagIds(phrase));
  return {
    where: { AND: parts },
    exact: {
      OR: [
        ...phrases.map((variant) => ({ title: { contains: variant } })),
        ...(exactTags.length > 0 ? [{ tags: { some: { tagId: { in: exactTags } } } }] : []),
      ],
    },
  };
}

async function exactTagIds(phrase: string): Promise<number[]> {
  const tags = await db.tag.findMany({
    where: { active: true, OR: [{ name: phrase }, { aliases: { some: { alias: phrase } } }] },
    select: { id: true },
    take: 5,
  });
  return tags.map((tag) => tag.id);
}
