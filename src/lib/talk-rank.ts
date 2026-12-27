// How Dr. Talk ranks the "For You" and "Trending" feeds (B8). Pure and
// deterministic: the same posts, member signals and clock give the same order.
// Every point comes with a reason, so the feed can say why a post is shown.

import type { InterestKey } from "@/lib/interests";
import { educationalTopicKeys } from "@/lib/talk-feed";

/** Why a post is in For You, strongest first. Wording: copy.forYou.why in src/content/threads.ts. */
export const reasonOrder = [
  "followed_author",
  "followed_topic",
  "interest",
  "discipline",
  "liked_topic",
  "recent_educational",
  "popular",
  "fresh",
] as const;
export type RankReason = (typeof reasonOrder)[number];

/**
 * The Dr. Talk topics each Step 3 interest points to (topic keys, see
 * threadCategorySeed). An interest with no list has no matching topic yet.
 */
export const interestTopics = {
  courses: ["learning-education"],
  live_sessions_cme: ["learning-education", "ayush-news-updates"],
  clinical_discussions_research: ["clinical-discussion", "case-study", "research-evidence"],
  books: ["books-classical-references"],
  building_a_brand: ["practice-hospital-management"],
  buying_medicines: ["medicines-formulations"],
  growing_a_practice: ["practice-hospital-management"],
  clinic_hospital_management: ["practice-hospital-management"],
  panchakarma_therapies: ["panchakarma-therapies"],
  distribution: [],
  opening_a_centre: ["practice-hospital-management", "panchakarma-therapies"],
  teaching_collaboration: ["learning-education", "ask-a-question"],
  quizzes_rewards: [],
  personal_wellness: ["diet-lifestyle"],
} as const satisfies Record<InterestKey, readonly string[]>;

/** The points each signal is worth. One place, so the ranking is easy to explain and to tune. */
export const rankWeights = {
  followedAuthor: 6,
  followedTopic: 4,
  interest: 3,
  discipline: 2,
  /** Per liked post in the same topic, up to `likedTopicCap`. */
  likedTopic: 0.5,
  likedTopicCap: 2,
  /** Per post hidden in the same topic, taken off up to `hiddenTopicCap`. */
  hiddenTopic: 1,
  hiddenTopicCap: 3,
  hiddenAuthor: 3,
  /** "Not interested" in a post: per post in the same topic (up to the cap), and per post by the same author. */
  notInterestedTopic: 1.5,
  notInterestedTopicCap: 4.5,
  notInterestedAuthor: 2,
  popularCap: 3,
  /** A brand-new post is worth this, halving every `freshHalfLifeHours`. */
  fresh: 6,
  freshHalfLifeHours: 48,
  educational: 1,
  /** Educational posts newer than this many days are mixed in. */
  educationalDays: 14,
  /** Every Nth place is a recent educational post. */
  mixEvery: 5,
} as const;

/** What the ranking needs to know about one post. */
export type RankPost = {
  id: number;
  createdAt: Date;
  authorId: string;
  categoryKey: string | null;
  /** The author's discipline (their category's system of medicine), if any. */
  authorDiscipline: string | null;
  likeCount: number;
  replyCount: number;
};

/** What the ranking knows about the member. */
export type RankProfile = {
  discipline: string | null;
  interests: readonly InterestKey[];
  followedAuthorIds: ReadonlySet<string>;
  followedTopicKeys: ReadonlySet<string>;
  /** Topic key -> how many of the member's recent likes were in it. */
  likedTopics: ReadonlyMap<string, number>;
  /** Topic key -> how many posts the member hid in it. */
  hiddenTopics: ReadonlyMap<string, number>;
  hiddenAuthorIds: ReadonlySet<string>;
  /** Topic key -> how many posts the member marked "Not interested" in it. */
  notInterestedTopics: ReadonlyMap<string, number>;
  notInterestedAuthorIds: ReadonlySet<string>;
};

export const emptyRankProfile: RankProfile = {
  discipline: null,
  interests: [],
  followedAuthorIds: new Set(),
  followedTopicKeys: new Set(),
  likedTopics: new Map(),
  hiddenTopics: new Map(),
  hiddenAuthorIds: new Set(),
  notInterestedTopics: new Map(),
  notInterestedAuthorIds: new Set(),
};

export type Ranked = { id: number; score: number; reasons: RankReason[] };

const educational: ReadonlySet<string> = new Set(educationalTopicKeys);
const hoursBetween = (later: Date, earlier: Date) =>
  Math.max(0, (later.getTime() - earlier.getTime()) / 3600_000);

/** The score of one post for one member, with the reasons that raised it. */
export function scoreForYou(post: RankPost, profile: RankProfile, now: Date): Ranked {
  const w = rankWeights;
  const reasons = new Set<RankReason>();
  let score = 0;
  const topic = post.categoryKey;
  const ageHours = hoursBetween(now, post.createdAt);

  if (profile.followedAuthorIds.has(post.authorId)) {
    score += w.followedAuthor;
    reasons.add("followed_author");
  }
  if (topic && profile.followedTopicKeys.has(topic)) {
    score += w.followedTopic;
    reasons.add("followed_topic");
  }
  if (topic && profile.interests.some((interest) => (interestTopics[interest] as readonly string[]).includes(topic))) {
    score += w.interest;
    reasons.add("interest");
  }
  if (profile.discipline && post.authorDiscipline === profile.discipline) {
    score += w.discipline;
    reasons.add("discipline");
  }
  const liked = topic ? (profile.likedTopics.get(topic) ?? 0) : 0;
  if (liked > 0) {
    score += Math.min(w.likedTopicCap, liked * w.likedTopic);
    reasons.add("liked_topic");
  }
  const hidden = topic ? (profile.hiddenTopics.get(topic) ?? 0) : 0;
  if (hidden > 0) score -= Math.min(w.hiddenTopicCap, hidden * w.hiddenTopic);
  if (profile.hiddenAuthorIds.has(post.authorId)) score -= w.hiddenAuthor;
  const notInterested = topic ? (profile.notInterestedTopics.get(topic) ?? 0) : 0;
  if (notInterested > 0) score -= Math.min(w.notInterestedTopicCap, notInterested * w.notInterestedTopic);
  if (profile.notInterestedAuthorIds.has(post.authorId)) score -= w.notInterestedAuthor;

  const popular = Math.min(w.popularCap, Math.log2(1 + post.likeCount + 2 * post.replyCount));
  if (popular >= 1) reasons.add("popular");
  score += popular;

  const fresh = w.fresh * 0.5 ** (ageHours / w.freshHalfLifeHours);
  if (fresh >= 3) reasons.add("fresh");
  score += fresh;

  if (topic && educational.has(topic) && ageHours <= w.educationalDays * 24) {
    score += w.educational;
    reasons.add("recent_educational");
  }
  return {
    id: post.id,
    // Fixed precision, so a float's last digit can never change the order.
    score: Math.round(score * 10_000) / 10_000,
    reasons: reasonOrder.filter((reason) => reasons.has(reason)),
  };
}

/** Best score first; the newest, then the highest id, settles a tie. */
function byScore(posts: Map<number, RankPost>) {
  return (a: Ranked, b: Ranked) =>
    b.score - a.score ||
    posts.get(b.id)!.createdAt.getTime() - posts.get(a.id)!.createdAt.getTime() ||
    b.id - a.id;
}

/**
 * The For You order: every post scored, then every `mixEvery`th place given to
 * the newest educational post not already placed (so there is always a mix of
 * recent educational discussion, whatever the member follows).
 */
export function rankForYou(posts: readonly RankPost[], profile: RankProfile, now: Date): Ranked[] {
  const byId = new Map(posts.map((post) => [post.id, post]));
  const scored = posts.map((post) => scoreForYou(post, profile, now)).sort(byScore(byId));
  const recentEducational = posts
    .filter(
      (post) =>
        post.categoryKey !== null &&
        educational.has(post.categoryKey) &&
        hoursBetween(now, post.createdAt) <= rankWeights.educationalDays * 24,
    )
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
    .map((post) => post.id);
  const scoreOf = new Map(scored.map((entry) => [entry.id, entry]));
  const placed = new Set<number>();
  const result: Ranked[] = [];
  let nextScored = 0;
  let nextEducational = 0;
  while (result.length < scored.length) {
    const educationalSlot = (result.length + 1) % rankWeights.mixEvery === 0;
    let entry: Ranked | undefined;
    if (educationalSlot) {
      while (nextEducational < recentEducational.length && placed.has(recentEducational[nextEducational]!)) {
        nextEducational++;
      }
      const id = recentEducational[nextEducational];
      if (id !== undefined) {
        const base = scoreOf.get(id)!;
        entry = base.reasons.includes("recent_educational")
          ? base
          : { ...base, reasons: [...base.reasons, "recent_educational"] };
      }
    }
    if (!entry) {
      while (placed.has(scored[nextScored]!.id)) nextScored++;
      entry = scored[nextScored]!;
    }
    placed.add(entry.id);
    result.push(entry);
  }
  return result;
}

/** What Trending needs: likes and replies in the last `trendingDays` days. */
export type TrendingPost = {
  id: number;
  createdAt: Date;
  recentLikes: number;
  recentReplies: number;
};

/** Trending points: a recent reply counts double a recent like. */
export const trendingScore = (post: Pick<TrendingPost, "recentLikes" | "recentReplies">): number =>
  post.recentLikes + 2 * post.recentReplies;

/** Highest trending score first; newest, then highest id, on a tie. */
export function rankTrending(posts: readonly TrendingPost[]): number[] {
  return [...posts]
    .sort(
      (a, b) =>
        trendingScore(b) - trendingScore(a) ||
        b.createdAt.getTime() - a.createdAt.getTime() ||
        b.id - a.id,
    )
    .map((post) => post.id);
}
