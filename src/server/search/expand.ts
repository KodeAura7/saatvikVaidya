import "server-only";
import { normaliseTerm } from "@/lib/search-text";
import { expandWord } from "@/server/threads/search";

// What a typed search stands for, in one place for every kind of result.
// Each word becomes its spellings from the alias tables (Hindi, English,
// Sanskrit and Hinglish: bukhar, jwara, fever), found by exact lookup, so
// related clinical concepts stay distinct. The `phrases` are what a title is
// compared with to rank exact matches first.

export type SearchTerms = {
  /** One list of spellings per typed word (the word itself first); every word must be found. */
  words: string[][];
  /** The whole search, or for a single word, each of its spellings. */
  phrases: string[];
};

/** Up to five words, as in the catalogue search. */
export const maxSearchWords = 5;

export const splitWords = (q: string | undefined): string[] =>
  (q ?? "").split(/\s+/).filter(Boolean).slice(0, maxSearchWords);

export async function expandSearch(q: string | undefined): Promise<SearchTerms> {
  const typed = splitWords(q);
  const words = await Promise.all(
    typed.map(async (word) => {
      const own = normaliseTerm(word);
      const { variants } = await expandWord(word);
      return [own, ...variants.filter((variant) => variant !== own)];
    }),
  );
  const phrases = words.length === 1 ? words[0]! : words.length > 1 ? [normaliseTerm(typed.join(" "))] : [];
  return { words, phrases };
}

/** "Every word is found in one of these fields, under any of its spellings", for a Prisma `AND`. */
export const everyWordMatches = <T>(words: string[][], fields: (variant: string) => T[]): { OR: T[] }[] =>
  words.map((variants) => ({ OR: variants.flatMap((variant) => fields(variant)) }));

/** Rows fetched per kind before ranking; the count still covers every match. */
export const RANK_POOL = 200;
