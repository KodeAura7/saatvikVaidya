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
