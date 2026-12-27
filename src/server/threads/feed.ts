import "server-only";
import { threadLimits, type ThreadView } from "@/lib/threads";
import {
  feedOrderOf,
  questionsTopicKey,
  trendingDays,
  type TalkFeedState,
} from "@/lib/talk-feed";
import {
  emptyRankProfile,
  rankForYou,
  rankTrending,
  type RankPost,
  type RankProfile,
  type TrendingPost,
} from "@/lib/talk-rank";
import { cleanInterests } from "@/lib/interests";
import { db } from "@/server/db";
import {
  feedBase,
  listThreadsPage,
  threadSelect,
  toThread,
  type ThreadFeedFilter,
  type ThreadFeedPage,
} from "@/server/threads/threads";

// The Dr. Talk feed, tab by tab (B8). Chronological tabs (Latest, Following,
// Questions, Saved) come from listThreadsPage. For You and Trending are
// ranked here, on the server, from a bounded pool of recent posts: the order
// is a pure function of the posts, the member's signals and the clock (see
// src/lib/talk-rank.ts), so it can be repeated and explained.

/** How many of the newest matching posts are ranked, and how far back they may be. */
const poolSize = 300;
const poolDays = 90;
/** How many of the member's recent likes and hides are read as feedback. */
const feedbackRows = 100;

/** The listThreadsPage filter a feed state means (the tab decides what the tab itself narrows). */
export function filterOfState(state: TalkFeedState, now?: Date): ThreadFeedFilter {
  const order = feedOrderOf(state);
  return {
    // The Questions tab is the "Ask a Question" topic, whatever topic was picked.
    categoryKey: state.feed === "questions" ? questionsTopicKey : state.category,
    following: state.feed === "following",
    saved: state.feed === "saved",
    collection: state.feed === "saved" ? state.collection : null,
    search: state.search,
    format: state.format,
    tagId: state.tag,
    discipline: state.discipline,
    postedBy: state.postedBy,
    date: state.date,
    verified: state.verified,
    unanswered: state.unanswered,
    references: state.references,
    order: order === "relevance" ? "relevance" : "latest",
    ...(now && { now }),
  };
}

/** The member signals the For You ranking reads, from the database. */
export async function readRankProfile(viewerId: string): Promise<RankProfile> {
  const [user, interests, authors, topics, likes, hides, notInterested] = await Promise.all([
    db.user.findUnique({
      where: { id: viewerId },
      select: { userType: { select: { discipline: true } } },
    }),
    db.userInterest.findMany({ where: { userId: viewerId }, select: { interest: true } }),
    db.userFollow.findMany({ where: { followerId: viewerId }, select: { followingId: true } }),
    db.threadTopicFollow.findMany({
      where: { userId: viewerId },
      select: { category: { select: { key: true } } },
    }),
    db.threadLike.findMany({
      where: { userId: viewerId },
      orderBy: { createdAt: "desc" },
      take: feedbackRows,
      select: { thread: { select: { category: { select: { key: true } } } } },
    }),
    db.threadHide.findMany({
      where: { userId: viewerId },
      orderBy: { createdAt: "desc" },
      take: feedbackRows,
      select: { thread: { select: { authorId: true, category: { select: { key: true } } } } },
    }),
    db.threadNotInterested.findMany({
      where: { userId: viewerId },
      orderBy: { createdAt: "desc" },
      take: feedbackRows,
      select: { thread: { select: { authorId: true, category: { select: { key: true } } } } },
    }),
  ]);
  const count = (keys: (string | undefined)[]) => {
    const map = new Map<string, number>();
    for (const key of keys) if (key) map.set(key, (map.get(key) ?? 0) + 1);
    return map;
  };
  return {
    discipline: user?.userType.discipline ?? null,
    interests: cleanInterests(interests.map((row) => row.interest)),
    followedAuthorIds: new Set(authors.map((row) => row.followingId)),
    followedTopicKeys: new Set(topics.map((row) => row.category.key)),
    likedTopics: count(likes.map((row) => row.thread.category?.key)),
    hiddenTopics: count(hides.map((row) => row.thread.category?.key)),
    hiddenAuthorIds: new Set(hides.map((row) => row.thread.authorId)),
    notInterestedTopics: count(notInterested.map((row) => row.thread.category?.key)),
    notInterestedAuthorIds: new Set(notInterested.map((row) => row.thread.authorId)),
  };
}

const rankedCursor = /^r(\d{1,4})$/;
const parseRankedCursor = (cursor: string | null): number => {
  const match = cursor ? rankedCursor.exec(cursor) : null;
  return match ? Number(match[1]) : 0;
};

/**
 * One page of a feed for a member. For You and Trending are ranked; the other
 * orders are newest first (a search lists its exact matches first). The page
 * cursor is opaque: pass back `nextCursor`.
 */
export async function listFeedPage(
  viewerId: string,
  state: TalkFeedState,
  cursor: string | null = null,
  now: Date = new Date(),
): Promise<ThreadFeedPage> {
  const filter = filterOfState(state, now);
  const order = feedOrderOf(state);
  if (order !== "for_you" && order !== "trending") {
    return listThreadsPage(viewerId, filter, cursor);
  }
  return listRankedPage(viewerId, filter, order, cursor, now);
}

async function listRankedPage(
  viewerId: string,
  filter: ThreadFeedFilter,
  order: "for_you" | "trending",
  cursor: string | null,
  now: Date,
): Promise<ThreadFeedPage> {
  const offset = parseRankedCursor(cursor);
  const { base } = await feedBase(viewerId, filter);
  const select = threadSelect(viewerId);
  const poolStart = new Date(now.getTime() - poolDays * 24 * 3600_000);
  const recentStart = new Date(now.getTime() - trendingDays * 24 * 3600_000);

  // Admin pins lead the first page of the plain For You feed, as they lead Latest.
  const pinnedOn = !filter.following && !filter.saved && !filter.search && order === "for_you";
  const pinned =
    pinnedOn && offset === 0
      ? await db.thread.findMany({
          where: { AND: [base, { pinnedAt: { not: null } }] },
          orderBy: [{ pinnedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
          take: 20,
          select,
        })
      : [];

  const pool = await db.thread.findMany({
    where: {
      AND: [base, { createdAt: { gte: poolStart, lte: now } }, ...(pinnedOn ? [{ pinnedAt: null }] : [])],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: poolSize,
    select: {
      id: true,
      authorId: true,
      createdAt: true,
      category: { select: { key: true } },
      author: { select: { userType: { select: { discipline: true } } } },
      _count: { select: { likes: true, replies: { where: { hidden: false } } } },
    },
  });

  let ids: number[];
  const reasons = new Map<number, string>();
  if (order === "trending") {
    const recent = await db.thread.findMany({
      where: { id: { in: pool.map((row) => row.id) } },
      select: {
        id: true,
        createdAt: true,
        _count: {
          select: {
            likes: { where: { createdAt: { gte: recentStart } } },
            replies: { where: { hidden: false, createdAt: { gte: recentStart } } },
          },
        },
      },
    });
    const trending: TrendingPost[] = recent.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      recentLikes: row._count.likes,
      recentReplies: row._count.replies,
    }));
    ids = rankTrending(trending);
  } else {
    const profile = await readRankProfile(viewerId).catch(() => emptyRankProfile);
    const posts: RankPost[] = pool.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      authorId: row.authorId,
      categoryKey: row.category?.key ?? null,
      authorDiscipline: row.author.userType.discipline,
      likeCount: row._count.likes,
      replyCount: row._count.replies,
    }));
    const ranked = rankForYou(posts, profile, now);
    ids = ranked.map((entry) => entry.id);
    for (const entry of ranked) {
      if (entry.reasons[0]) reasons.set(entry.id, entry.reasons[0]);
    }
  }

  const pageIds = ids.slice(offset, offset + threadLimits.page);
  const rows = pageIds.length
    ? await db.thread.findMany({ where: { id: { in: pageIds } }, select })
    : [];
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const page: ThreadView[] = pageIds.flatMap((id) => {
    const row = rowById.get(id);
    return row ? [{ ...toThread(row, viewerId), whyKey: reasons.get(id) ?? null }] : [];
  });
  const end = offset + threadLimits.page;
  return {
    threads: [...pinned.map((row) => toThread(row, viewerId)), ...page],
    nextCursor: end < ids.length ? `r${end}` : null,
  };
}
