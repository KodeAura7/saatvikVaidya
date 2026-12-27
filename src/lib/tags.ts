// Dr. Talk tag rules shared by the server and the composer. Text lives in
// src/content/threads.ts.

import { normaliseTerm } from "@/lib/search-text";

/** Up to this many tags on one talk. */
export const maxTagsPerThread = 3;

/** The most tag search results the composer lists at a time. */
export const tagSearchLimit = 8;

/** Longest text the tag search and suggestions read. */
export const tagSearchMax = 100;

/** A tag as the composer, cards and the feed filter show it. */
export type TagView = { id: number; name: string };

/** A search result: the tag, and the alias the text matched when it was not the tag's own name. */
export type TagMatch = TagView & { matchedAlias: string | null };

/** The address of the feed filtered to one tag. */
export const tagFeedHref = (tagId: number) => `/doctor-talk?tag=${tagId}`;

/**
 * The topics' keywords, for suggesting one topic from what the author has
 * written. The author always confirms it. Keys are the thread category keys.
 * On a tie the earlier (more specific) topic wins, so "Ask a Question" and
 * "Clinical Discussion" come last.
 */
const topicWords: readonly { key: string; words: readonly string[] }[] = [
  { key: "case-study", words: ["case study", "case presentation", "case report", "presented with", "patient came", "year old", "year-old", "k/c/o"] },
  { key: "medicines-formulations", words: ["churna", "vati", "gutika", "bhasma", "asava", "arishta", "ghrita", "taila", "kwatha", "formulation", "medicine", "dosage", "herb"] },
  { key: "panchakarma-therapies", words: ["panchakarma", "vamana", "virechana", "basti", "nasya", "shirodhara", "abhyanga", "swedana", "raktamokshana", "therapy", "agnikarma"] },
  { key: "diet-lifestyle", words: ["diet", "pathya", "apathya", "dinacharya", "ritucharya", "lifestyle", "meal", "nutrition", "sleep", "exercise"] },
  { key: "books-classical-references", words: ["samhita", "sutra", "shloka", "classical", "textbook", "chapter", "hridaya", "nidana", "reference book", "book "] },
  { key: "research-evidence", words: ["research", "study shows", "trial", "meta-analysis", "systematic review", "evidence", "journal", "publication", "pubmed"] },
  { key: "learning-education", words: ["exam", "syllabus", "bams", "mbbs", "internship", "neet", "aiapget", "course", "student", "learning", "workshop", "cme"] },
  { key: "practice-hospital-management", words: ["clinic setup", "opd", "ipd", "hospital", "practice management", "staff", "billing", "nabh", "pharmacy management"] },
  { key: "ayush-news-updates", words: ["ministry of ayush", "ncism", "notification", "circular", "announcement", "government", "ccras", "gazette", "ayush news"] },
  { key: "ask-a-question", words: ["?", "how do you", "how to", "what is", "which ", "can anyone", "any suggestion", "please advise", "kindly guide", "doubt"] },
  { key: "clinical-discussion", words: ["patient", "symptom", "diagnosis", "treatment", "clinical", "management of", "disease", "condition"] },
];

/** The topic key that best fits the text, or null when nothing in it points to one. */
export function suggestTopicKey(text: string): string | null {
  const lower = normaliseTerm(text);
  if (lower.length < 10) return null;
  let best: { key: string; score: number } | null = null;
  for (const topic of topicWords) {
    const score = topic.words.reduce((sum, word) => sum + (lower.includes(word) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) best = { key: topic.key, score };
  }
  return best?.key ?? null;
}
