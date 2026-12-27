import { describe, expect, it } from "vitest";
import {
  emptyRankProfile,
  interestTopics,
  rankForYou,
  rankTrending,
  scoreForYou,
  type RankPost,
  type RankProfile,
} from "./talk-rank";
import { interestKeys } from "./interests";

const now = new Date("2026-12-28T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3600_000);

let nextId = 1;
const post = (over: Partial<RankPost> = {}): RankPost => ({
  id: nextId++,
  createdAt: hoursAgo(1),
  authorId: "a",
  categoryKey: "general",
  authorDiscipline: null,
  likeCount: 0,
  replyCount: 0,
  ...over,
});
const profile = (over: Partial<RankProfile> = {}): RankProfile => ({ ...emptyRankProfile, ...over });

describe("scoreForYou", () => {
  it("rewards followed authors and topics, interests and the member's discipline, each with a reason", () => {
    const p = post({ authorId: "doc", categoryKey: "panchakarma-therapies", authorDiscipline: "ayurveda" });
    const none = scoreForYou(p, profile(), now);
    const all = scoreForYou(
      p,
      profile({
        discipline: "ayurveda",
        interests: ["panchakarma_therapies"],
        followedAuthorIds: new Set(["doc"]),
        followedTopicKeys: new Set(["panchakarma-therapies"]),
      }),
      now,
    );
    expect(all.score).toBeGreaterThan(none.score + 14);
    expect(all.reasons.slice(0, 4)).toEqual(["followed_author", "followed_topic", "interest", "discipline"]);
  });

  it("learns from likes and hides", () => {
    const p = post({ categoryKey: "diet-lifestyle", authorId: "x" });
    const base = scoreForYou(p, profile(), now).score;
    const liked = scoreForYou(p, profile({ likedTopics: new Map([["diet-lifestyle", 4]]) }), now);
    expect(liked.score).toBe(Math.round((base + 2) * 10_000) / 10_000);
    expect(liked.reasons).toContain("liked_topic");
    expect(scoreForYou(p, profile({ hiddenTopics: new Map([["diet-lifestyle", 2]]) }), now).score).toBeCloseTo(base - 2, 3);
    expect(scoreForYou(p, profile({ hiddenAuthorIds: new Set(["x"]) }), now).score).toBeCloseTo(base - 3, 3);
  });

  it("prefers newer posts, and caps what popularity adds", () => {
    const fresh = scoreForYou(post({ createdAt: hoursAgo(1) }), profile(), now).score;
    const old = scoreForYou(post({ createdAt: hoursAgo(24 * 20) }), profile(), now).score;
    expect(fresh).toBeGreaterThan(old);
    const viral = scoreForYou(post({ likeCount: 10_000, replyCount: 10_000, createdAt: hoursAgo(24 * 20) }), profile(), now).score;
    expect(viral - old).toBeLessThanOrEqual(3.0001);
  });

  it("maps every interest to a list (some have no matching topic yet)", () => {
    expect(Object.keys(interestTopics).sort()).toEqual([...interestKeys].sort());
  });
});

describe("rankForYou", () => {
  const posts = () => [
    post({ id: 1, createdAt: hoursAgo(5), categoryKey: "general" }),
    post({ id: 2, createdAt: hoursAgo(3), categoryKey: "general", authorId: "doc" }),
    post({ id: 3, createdAt: hoursAgo(9), categoryKey: "general" }),
    post({ id: 4, createdAt: hoursAgo(2), categoryKey: "general" }),
    post({ id: 5, createdAt: hoursAgo(30), categoryKey: "general" }),
    post({ id: 6, createdAt: hoursAgo(100), categoryKey: "research-evidence" }),
    post({ id: 7, createdAt: hoursAgo(7), categoryKey: "general" }),
  ];
  const member = profile({ followedAuthorIds: new Set(["doc"]) });

  it("is deterministic: the same inputs give the same order, whatever order the posts arrive in", () => {
    const first = rankForYou(posts(), member, now).map((entry) => entry.id);
    const again = rankForYou(posts(), member, now).map((entry) => entry.id);
    const shuffled = rankForYou([...posts()].reverse(), member, now).map((entry) => entry.id);
    expect(again).toEqual(first);
    expect(shuffled).toEqual(first);
    expect(first[0]).toBe(2);
    expect(new Set(first).size).toBe(first.length);
  });

  it("breaks a tie by the newer post, then the higher id", () => {
    const a = post({ id: 10, createdAt: hoursAgo(2) });
    const b = post({ id: 11, createdAt: hoursAgo(2) });
    const c = post({ id: 12, createdAt: hoursAgo(4) });
    // All three score alike except for age: 12 is older, so last; 11 beats 10 on id.
    expect(rankForYou([c, a, b], emptyRankProfile, now).map((entry) => entry.id)).toEqual([11, 10, 12]);
  });

  it("gives every fifth place to a recent educational post, and says so", () => {
    const ranked = rankForYou(posts(), member, now);
    expect(ranked[4]!.id).toBe(6);
    expect(ranked[4]!.reasons).toContain("recent_educational");
  });

  it("returns nothing for nothing", () => {
    expect(rankForYou([], member, now)).toEqual([]);
  });
});

describe("rankTrending", () => {
  it("weighs a recent reply as two likes, and breaks ties by newest", () => {
    const order = rankTrending([
      { id: 1, createdAt: hoursAgo(10), recentLikes: 3, recentReplies: 0 },
      { id: 2, createdAt: hoursAgo(20), recentLikes: 0, recentReplies: 3 },
      { id: 3, createdAt: hoursAgo(5), recentLikes: 4, recentReplies: 0 },
      { id: 4, createdAt: hoursAgo(1), recentLikes: 0, recentReplies: 0 },
    ]);
    expect(order).toEqual([2, 3, 1, 4]);
    // Two replies equal four likes: the newer post goes first.
    expect(
      rankTrending([
        { id: 5, createdAt: hoursAgo(20), recentLikes: 0, recentReplies: 2 },
        { id: 6, createdAt: hoursAgo(5), recentLikes: 4, recentReplies: 0 },
      ]),
    ).toEqual([6, 5]);
  });
});
