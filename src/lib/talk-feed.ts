// Dr. Talk feed tabs and filters: the vocabulary shared by the address, the
// pages and the server (B8). Wording lives in src/content/threads.ts.

import { z } from "zod";
import { threadFormats, threadSearchMax, type ThreadFormat } from "@/lib/threads";

/** The five tabs, in the spec's order. "For You" is the members' default. */
export const feedTabs = ["for_you", "following", "latest", "questions", "saved"] as const;
export type FeedTab = (typeof feedTabs)[number];
export const defaultFeedTab: FeedTab = "for_you";

/** Tabs a signed-out visitor never gets (they need a member's own data). */
export const personalTabs: readonly FeedTab[] = ["for_you", "following", "saved"];

/** The key of the "Ask a Question" topic: the Questions tab and Unanswered filter. */
export const questionsTopicKey = "ask-a-question";

/** Topics whose posts count as having references ("Posts with References"). */
export const referenceTopicKeys = ["books-classical-references", "research-evidence"] as const;
/** Tag library groups (Books & Literature, Research & Scientific Evidence) that do the same. */
export const referenceTagGroupKeys = ["13-books-literature", "14-research-scientific-evidence"] as const;

/** Topics counted as educational: the "recent educational posts" mixed into For You. */
export const educationalTopicKeys = [
  "learning-education",
  "research-evidence",
  "books-classical-references",
  "case-study",
  "clinical-discussion",
] as const;

/** The Discipline filter. Each is the author's category discipline (src/lib/categories.ts). */
export const feedDisciplines = [
  "ayurveda",
  "yoga_naturopathy",
  "unani",
  "homoeopathy",
  "siddha",
  "sowa_rigpa",
  "allopathy",
  "other_healthcare",
] as const;
export type FeedDiscipline = (typeof feedDisciplines)[number];

/**
 * "Other Healthcare" has no system of medicine of its own: it means authors
 * whose category role is one of these (Other Healthcare Professional,
 * Therapist / Nursing Professional).
 */
export const otherHealthcareRoles = ["other_healthcare", "therapist"] as const;

/**
 * The Posted By filter: which author roles each choice means (the role of the
 * author's category, src/lib/categories.ts). "official" is not a role: it is
 * the staff accounts (see isOfficialAuthor).
 */
export const postedByRoles = {
  doctors: ["doctor", "yoga_teacher"],
  students: ["student"],
  teachers: ["yoga_teacher"],
  healthcare: ["other_healthcare"],
  therapy_nursing: ["therapist"],
  hospitals_clinics: ["clinic", "hospital"],
  colleges: ["college"],
} as const satisfies Record<string, readonly string[]>;
export const feedPostedBy = [...(Object.keys(postedByRoles) as (keyof typeof postedByRoles)[]), "official"] as const;
export type FeedPostedBy = (typeof feedPostedBy)[number];

/** The Date filter: how far back (rolling windows, not calendar periods). */
export const dateWindowsMs = {
  today: 24 * 3600_000,
  week: 7 * 24 * 3600_000,
  month: 30 * 24 * 3600_000,
  year: 365 * 24 * 3600_000,
} as const;
export const feedDates = ["today", "week", "month", "year"] as const;
export type FeedDate = (typeof feedDates)[number];

/** The order. "relevance" only means something with a keyword search. */
export const feedSorts = ["latest", "trending", "relevance"] as const;
export type FeedSort = (typeof feedSorts)[number];

/** Trending counts likes and replies of this many recent days. */
export const trendingDays = 7;

/** Saved collections: a member may keep this many, with names of up to this length. */
export const collectionLimits = { name: 60, perMember: 20 } as const;

/** Saved tab: one collection by id, or the saves not filed in any collection. */
export type CollectionFilter = number | "none" | null;

/** The feed's tab, search and filters, as they appear in the address (/doctor-talk?feed=saved&q=…). */
export type TalkFeedState = {
  feed: FeedTab;
  category: string | null;
  format: ThreadFormat | null;
  search: string | null;
  /** One library tag (its id); separate from the topic. */
  tag: number | null;
  discipline: FeedDiscipline | null;
  postedBy: FeedPostedBy | null;
  date: FeedDate | null;
  sort: FeedSort | null;
  /** Verified Profiles Only. */
  verified: boolean;
  /** Unanswered Questions: "Ask a Question" posts with no replies. */
  unanswered: boolean;
  /** Posts with References. */
  references: boolean;
  collection: CollectionFilter;
};

export const emptyFeedState: TalkFeedState = {
  feed: defaultFeedTab,
  category: null,
  format: null,
  search: null,
  tag: null,
  discipline: null,
  postedBy: null,
  date: null,
  sort: null,
  verified: false,
  unanswered: false,
  references: false,
  collection: null,
};

/** The address for a feed state; empty parts and defaults are left out. */
export function talkFeedHref(state: TalkFeedState): string {
  const params = new URLSearchParams();
  if (state.feed !== defaultFeedTab) params.set("feed", state.feed);
  if (state.category) params.set("category", state.category);
  if (state.format) params.set("format", state.format);
  if (state.search) params.set("q", state.search);
  if (state.tag) params.set("tag", String(state.tag));
  if (state.discipline) params.set("discipline", state.discipline);
  if (state.postedBy) params.set("by", state.postedBy);
  if (state.date) params.set("date", state.date);
  if (state.sort) params.set("sort", state.sort);
  if (state.verified) params.set("verified", "1");
  if (state.unanswered) params.set("unanswered", "1");
  if (state.references) params.set("refs", "1");
  if (state.feed === "saved" && state.collection !== null) {
    params.set("collection", String(state.collection));
  }
  const query = params.toString();
  return query ? `/doctor-talk?${query}` : "/doctor-talk";
}

/** The filters a member can set in the Filters panel, apart from the tab and the search. */
export function activeFilterCount(state: TalkFeedState): number {
  return [
    state.category,
    state.format,
    state.tag,
    state.discipline,
    state.postedBy,
    state.date,
    state.sort,
    state.verified,
    state.unanswered,
    state.references,
  ].filter(Boolean).length;
}

/** True when anything narrows the feed beyond its tab (search included). */
export const isNarrowed = (state: TalkFeedState): boolean =>
  activeFilterCount(state) > 0 || Boolean(state.search);

const flag = z
  .string()
  .optional()
  .transform((value) => value === "1");

const feedAddress = z.object({
  feed: z.enum(feedTabs).optional().catch(undefined),
  category: z.string().trim().max(80).optional().catch(undefined),
  format: z.enum(threadFormats).optional().catch(undefined),
  q: z.string().trim().max(threadSearchMax).optional().catch(undefined),
  tag: z.coerce.number().int().positive().optional().catch(undefined),
  discipline: z.enum(feedDisciplines).optional().catch(undefined),
  by: z.enum(feedPostedBy).optional().catch(undefined),
  date: z.enum(feedDates).optional().catch(undefined),
  sort: z.enum(feedSorts).optional().catch(undefined),
  verified: flag,
  unanswered: flag,
  refs: flag,
  collection: z
    .union([z.literal("none"), z.coerce.number().int().positive()])
    .optional()
    .catch(undefined),
});

/**
 * The feed state in an address. Anything unknown falls back to "all". The
 * topic is checked against the real topics by the page; a collection that is
 * not the member's finds nothing (the server checks the owner).
 */
export function parseFeedState(params: Record<string, string | string[] | undefined>): TalkFeedState {
  const text: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    text[key] = Array.isArray(value) ? value[0] : value;
  }
  const parsed = feedAddress.parse(text);
  const feed = parsed.feed ?? defaultFeedTab;
  return {
    feed,
    category: parsed.category || null,
    format: parsed.format ?? null,
    search: parsed.q || null,
    tag: parsed.tag ?? null,
    discipline: parsed.discipline ?? null,
    postedBy: parsed.by ?? null,
    date: parsed.date ?? null,
    // Relevance only means something for a keyword search.
    sort: parsed.sort === "relevance" && !parsed.q ? null : (parsed.sort ?? null),
    verified: parsed.verified,
    unanswered: parsed.unanswered,
    references: parsed.refs,
    collection: feed === "saved" ? (parsed.collection ?? null) : null,
  };
}

/** What a feed shows, in order: the ordering the server applies for a state. */
export type FeedOrder = "for_you" | "latest" | "relevance" | "trending";

/** The order a state means: an explicit choice, else the tab's own (For You ranks; a search lists exact matches first). */
export function feedOrderOf(state: Pick<TalkFeedState, "feed" | "sort" | "search">): FeedOrder {
  if (state.sort === "trending") return "trending";
  if (state.sort === "latest") return "latest";
  if (state.search) return "relevance";
  return state.feed === "for_you" ? "for_you" : "latest";
}
