// Text rules shared by search and tags: one way to normalise what a member
// types, so "Harad", "harad " and "हरड़" (typed either way) are looked up the
// same. Pure functions; no database.

/** Zero-width joiners and marks that some keyboards insert in Devanagari. */
const invisible = /[​-‍⁠﻿]/g;

/**
 * A search term in its one stored form: Unicode NFC (so a Devanagari letter
 * with a nukta is always the same characters), lower case, curly quotes made
 * straight, invisible characters removed and spaces collapsed.
 */
export function normaliseTerm(text: string): string {
  return text
    .normalize("NFC")
    .replace(invisible, "")
    .replace(/[‘’ʼ]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** The words of a search, split where MySQL's tokenizer splits (punctuation and spaces). */
export function searchWordsOf(text: string): string[] {
  return normaliseTerm(text)
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

/** True if the term is plain Latin text (the full-text index handles it); Devanagari and others are matched by substring. */
export const isLatinTerm = (term: string): boolean => /^[\p{Script=Latin}\p{N}\s'&-]+$/u.test(term);

/**
 * How well a title matches a search, best first: 0 the title is the search,
 * 1 it starts with it, 2 it contains it, 3 only other fields matched.
 * `phrases` are the whole search and, for one word, its Hindi, English,
 * Sanskrit and Hinglish spellings (the alias table). It is a plain
 * comparison of normalised text: no fuzzy matching, so related clinical
 * concepts (for example Jwara and Amavata) never merge.
 */
export type TitleRank = 0 | 1 | 2 | 3;

export function titleRank(title: string, phrases: readonly string[]): TitleRank {
  const text = normaliseTerm(title);
  let best: TitleRank = 3;
  for (const raw of phrases) {
    const phrase = normaliseTerm(raw);
    if (!phrase) continue;
    if (text === phrase) return 0;
    if (text.startsWith(phrase)) best = Math.min(best, 1) as TitleRank;
    else if (text.includes(phrase)) best = Math.min(best, 2) as TitleRank;
  }
  return best;
}

/** The best `take` rows by title match; ties keep their incoming order. */
export function rankByTitle<T>(
  rows: readonly T[],
  titleOf: (row: T) => string,
  phrases: readonly string[],
  take: number,
): T[] {
  return rows
    .map((row, index) => ({ row, index, rank: titleRank(titleOf(row), phrases) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, Math.max(0, take))
    .map((entry) => entry.row);
}
