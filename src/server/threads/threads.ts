import "server-only";
import { z } from "zod";
import {
  authorIdentity,
  moderationLimits,
  reportContextMax,
  visitorGate,
  type BlurredPreview,
  type HeldView,
  type ThreadCapabilities,
  encodeCursor,
  parseCursor,
  pollLimits,
  linkHost,
  normalizeLink,
  profilePinLimit,
  reportReasons,
  threadImageUpload,
  threadVideoUpload,
  replyMediaUpload,
  clinicalCaseTopicKeys,
  isVideoType,
  threadLimits,
  type PollView,
  type ThreadFormat,
  type ThreadStatus,
  type ReplyView,
  type ThreadCategoryView,
  type ThreadView,
} from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import {
  dateWindowsMs,
  feedDisciplines,
  otherHealthcareRoles,
  postedByRoles,
  questionsTopicKey,
  referenceTagGroupKeys,
  referenceTopicKeys,
  type CollectionFilter,
  type FeedDate,
  type FeedDiscipline,
  type FeedPostedBy,
} from "@/lib/talk-feed";
import type { VerificationStatusValue } from "@/lib/verification";
import { logAdminAction } from "@/server/admin/audit";
import type { Prisma } from "@/generated/prisma/client";
import { rateLimitRules } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { capabilitiesOfActiveRole } from "@/lib/roles";
import { db } from "@/server/db";
import { readRoles } from "@/server/roles/roles";
import { deleteFilesQuietly, getStorage, newFileKey } from "@/server/storage";
import { checkUpload } from "@/server/storage/files";
import {
  canOpenRestricted,
  memberThreadWhere,
  publicThreadWhere,
  publishedThreadWhere,
} from "@/server/threads/access";
import { feedPrivacyConditions, isBlockedBy } from "@/server/threads/blocks";
import { notifyFollowersOfThread } from "@/server/threads/follows";
import { fetchLinkPreview } from "@/server/threads/link-preview";
import { notifyReply } from "@/server/threads/reply-notify";
import { threadSearchConditions } from "@/server/threads/search";
import { resolveTag, threadTagSelect, validateTagIds } from "@/server/threads/tags";
import type { TagView } from "@/lib/tags";

// Dr. Talk threads: a feed that signed-in users read, like and comment on;
// members with publishing rights (src/lib/threads.ts getThreadCapabilities)
// also post. Every write checks the member's capabilities from the database
// (not the session cookie), and the author is always the session's user id,
// never the form's. Only "published" talks reach the feed, search and the
// signed-out preview; a held talk is seen by its author and the reviewers.

/**
 * Talks anyone may see: not hidden by an admin, not held for review and not a
 * restricted clinical case. Re-exported from ./access, where the rule lives.
 */
export { publicThreadWhere };

/**
 * Talks this viewer may open: the public ones, plus the viewer's own held
 * talks, plus every non-hidden talk for a reviewer (an admin with the
 * content permission).
 */
async function visibleThreadWhere(viewerId: string, isReviewer: boolean): Promise<Prisma.ThreadWhereInput> {
  if (isReviewer) return { hidden: false };
  // A restricted clinical case opens only for members verified by our team.
  const restricted = (await canOpenRestricted(viewerId)) ? {} : { visibility: "public" as const };
  return { hidden: false, ...restricted, OR: [{ status: "published" }, { authorId: viewerId }] };
}

const authorSelect = {
  select: {
    id: true,
    name: true,
    verificationStatus: true,
    role: true,
    userType: { select: { key: true } },
    // Only the role the member wrote: no phone, email or documents.
    professionalProfile: { select: { designation: true, draft: true } },
    // The role they act as (A9): posts show this identity, not the primary one.
    activeRole: {
      select: {
        status: true,
        designation: true,
        draft: true,
        userType: { select: { key: true } },
      },
    },
  },
} as const;

type AuthorRow = {
  id: string;
  name: string;
  verificationStatus: VerificationStatusValue;
  role: "user" | "admin";
  userType: { key: string };
  professionalProfile: { designation: string | null; draft: boolean } | null;
  activeRole?: {
    status: VerificationStatusValue;
    designation: string | null;
    draft: boolean;
    userType: { key: string };
  } | null;
};

/** The public identity of an author or commenter (see authorIdentity in src/lib/threads.ts). */
export const toAuthor = (row: AuthorRow) => {
  // A member who acts as another role shows that role's category and status.
  const acting = row.activeRole ?? null;
  return authorIdentity({
    id: row.id,
    name: row.name,
    userTypeKey: acting ? acting.userType.key : row.userType.key,
    verificationStatus: acting ? acting.status : row.verificationStatus,
    isStaff: row.role === "admin",
    designation: acting
      ? acting.draft
        ? null
        : acting.designation
      : row.professionalProfile && !row.professionalProfile.draft
        ? row.professionalProfile.designation
        : null,
  });
};

/** What this member may do in Dr. Talk, read fresh from the database (nothing for an unknown id). */
export async function getCapabilitiesFor(userId: string): Promise<ThreadCapabilities> {
  // Computed for the ACTIVE role (A9): a distributor whose doctor role is
  // still pending cannot publish; approval enables the composer under that
  // role only.
  const set = await readRoles(userId);
  return capabilitiesOfActiveRole(set && { userTypeKey: set.active.userTypeKey, status: set.active.status });
}

/** Active categories in admin order: the composer's choices and the feed's filters. */
export async function listThreadCategories(): Promise<ThreadCategoryView[]> {
  return db.threadCategory.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, key: true, name: true },
  });
}

export type ThreadRow = {
  id: number;
  authorId: string;
  category: { key: string; name: string; active: boolean } | null;
  title: string;
  body: string;
  createdAt: Date;
  author: AuthorRow & { followers: { followerId: string }[] };
  _count: { replies: number; likes: number };
  likes: { userId: string }[];
  saves: { userId: string; collectionId: number | null }[];
  pollOptions: { id: number; label: string; _count: { votes: number } }[];
  pollVotes: { optionId: number }[];
  images: { id: number; contentType: string }[];
  visibility: "public" | "restricted";
  tags: { tag: TagView }[];
  linkUrl: string | null;
  linkTitle: string | null;
  pinnedAt: Date | null;
  profilePinnedAt: Date | null;
  status: "published" | "under_review" | "changes_needed" | "not_published" | "withdrawn";
  statusReason: string | null;
  commentsClosed: boolean;
  appealText: string | null;
};

export const threadSelect = (viewerId: string) =>
  ({
    id: true,
    authorId: true,
    category: { select: { key: true, name: true, active: true } },
    title: true,
    body: true,
    createdAt: true,
    author: {
      select: {
        ...authorSelect.select,
        followers: { where: { followerId: viewerId }, select: { followerId: true } },
      },
    },
    _count: { select: { replies: { where: { hidden: false } }, likes: true } },
    likes: { where: { userId: viewerId }, select: { userId: true } },
    saves: { where: { userId: viewerId }, select: { userId: true, collectionId: true } },
    pollOptions: {
      orderBy: { position: "asc" },
      select: { id: true, label: true, _count: { select: { votes: true } } },
    },
    pollVotes: { where: { userId: viewerId }, select: { optionId: true } },
    images: { orderBy: { position: "asc" }, select: { id: true, contentType: true } },
    visibility: true,
    tags: threadTagSelect,
    linkUrl: true,
    linkTitle: true,
    pinnedAt: true,
    profilePinnedAt: true,
    status: true,
    statusReason: true,
    commentsClosed: true,
    appealText: true,
  }) as const;

function toPoll(row: ThreadRow, viewerId: string): PollView | null {
  if (row.pollOptions.length === 0) return null;
  const options = row.pollOptions.map((option) => ({
    id: option.id,
    label: option.label,
    votes: option._count.votes,
  }));
  const myOptionId = row.pollVotes[0]?.optionId ?? null;
  return {
    options,
    totalVotes: options.reduce((sum, option) => sum + option.votes, 0),
    myOptionId,
    showResults: myOptionId !== null || row.authorId === viewerId,
  };
}

function toHeld(row: ThreadRow, viewerId: string): HeldView | null {
  if (row.status === "published") return null;
  return {
    status: row.status,
    reason: row.statusReason,
    canAppeal:
      row.status === "not_published" && row.appealText === null && row.authorId === viewerId,
    appealed: row.appealText !== null,
  };
}

export const toThread = (row: ThreadRow, viewerId: string): ThreadView => ({
  id: row.id,
  category: row.category?.active
    ? { key: row.category.key, name: row.category.name }
    : null,
  title: row.title,
  body: row.body,
  author: toAuthor(row.author),
  createdAt: row.createdAt.toISOString(),
  replyCount: row._count.replies,
  likeCount: row._count.likes,
  likedByMe: row.likes.length > 0,
  savedByMe: row.saves.length > 0,
  authorFollowedByMe: row.author.followers.length > 0,
  poll: toPoll(row, viewerId),
  images: row.images.filter((image) => !isVideoType(image.contentType)).map((image) => image.id),
  videos: row.images.filter((image) => isVideoType(image.contentType)).map((image) => image.id),
  clinicalCase: row.visibility === "restricted",
  tags: row.tags.map((entry) => entry.tag),
  link: row.linkUrl
    ? { url: row.linkUrl, title: row.linkTitle, host: linkHost(row.linkUrl) }
    : null,
  pinned: row.pinnedAt !== null,
  profilePinned: row.profilePinnedAt !== null,
  commentsClosed: row.commentsClosed,
  held: toHeld(row, viewerId),
  whyKey: null,
  collectionId: row.saves[0]?.collectionId ?? null,
});

/** Which threads a feed shows besides the newest of all. */
export type ThreadFeedFilter = {
  /** Only this active category. */
  categoryKey?: string | null;
  /** Only threads by this author (their profile). */
  authorId?: string;
  /** Only threads by accounts or in topics the viewer follows (the "Following" tab). */
  following?: boolean;
  /** Only threads the viewer saved (the "Saved" tab). */
  saved?: boolean;
  /** With `saved`: one of the viewer's collections, or "none" for saves not filed. */
  collection?: CollectionFilter;
  /** Words to find in the title or details ("Search discussions"). */
  search?: string | null;
  /** Only one kind of talk: text, photo, video link or poll ("Content Type"). */
  format?: ThreadFormat | null;
  /** Only talks with this library tag (an old merged id leads to the tag it became). */
  tagId?: number | null;
  /** Author's discipline (from their category). */
  discipline?: FeedDiscipline | null;
  /** Author's kind (Doctors, Students / Interns...). */
  postedBy?: FeedPostedBy | null;
  /** Posted within the last today / week / month / year. */
  date?: FeedDate | null;
  /** Only authors verified by our team (and the official account). */
  verified?: boolean;
  /** Only "Ask a Question" talks with no replies yet. */
  unanswered?: boolean;
  /** Only talks with references: a link, a Books or Research topic, or a Books or Research tag. */
  references?: boolean;
  /** With a search: "latest" lists the matches newest first, without the exact matches first (the default). */
  order?: "latest" | "relevance";
  /** "Now" for the Date filter; tests pass a fixed time. */
  now?: Date;
};

/** The viewer-independent part of the narrowing filters, as extra conditions to AND together. */
export function narrowingConditions(
  viewerId: string,
  filter: ThreadFeedFilter,
): Prisma.ThreadWhereInput[] {
  const out: Prisma.ThreadWhereInput[] = [];
  if (filter.following) {
    out.push({
      OR: [
        { author: { followers: { some: { followerId: viewerId } } } },
        { category: { is: { active: true, followers: { some: { userId: viewerId } } } } },
      ],
    });
  }
  if (filter.saved) {
    const collection = filter.collection ?? undefined;
    out.push({
      saves: {
        some: {
          userId: viewerId,
          ...(collection === "none" && { collectionId: null }),
          ...(typeof collection === "number" && { collectionId: collection }),
        },
      },
    });
  }
  if (filter.discipline && feedDisciplines.includes(filter.discipline)) {
    out.push({
      author: {
        userType:
          filter.discipline === "other_healthcare"
            ? { roleKey: { in: [...otherHealthcareRoles] } }
            : { discipline: filter.discipline },
      },
    });
  }
  if (filter.postedBy === "official") {
    out.push({ author: { role: "admin" } });
  } else if (filter.postedBy) {
    out.push({ author: { userType: { roleKey: { in: [...postedByRoles[filter.postedBy]] } } } });
  }
  if (filter.date) {
    const now = filter.now ?? new Date();
    out.push({ createdAt: { gte: new Date(now.getTime() - dateWindowsMs[filter.date]) } });
  }
  if (filter.verified) {
    out.push({
      author: {
        OR: [
          { role: "admin" },
          { verificationStatus: "approved", userType: { requiresVerification: true } },
        ],
      },
    });
  }
  if (filter.unanswered) {
    out.push({
      category: { is: { key: questionsTopicKey, active: true } },
      replies: { none: { hidden: false } },
    });
  }
  if (filter.references) {
    out.push({
      OR: [
        { linkUrl: { not: null } },
        { category: { is: { key: { in: [...referenceTopicKeys] } } } },
        {
          tags: {
            some: {
              tag: {
                groups: { some: { group: { key: { in: [...referenceTagGroupKeys] } } } },
              },
            },
          },
        },
      ],
    });
  }
  return out;
}

/** The database condition for one format of talk (see ThreadFormat). */
function formatWhere(format: ThreadFormat) {
  switch (format) {
    case "poll":
      return { pollOptions: { some: {} } };
    case "video":
      return { OR: [{ linkUrl: { not: null } }, { images: { some: { contentType: { startsWith: "video/" } } } }] };
    case "photo":
      return {
        linkUrl: null,
        images: { some: { contentType: { startsWith: "image/" } } },
        pollOptions: { none: {} },
      };
    case "text":
      return { linkUrl: null, images: { none: {} }, pollOptions: { none: {} } };
  }
}

export type ThreadFeedPage = {
  threads: ThreadView[];
  /** Pass to the next call for the following page; null on the last page. */
  nextCursor: string | null;
};

/**
 * The database condition every feed shares (public talks the viewer did not
 * hide, narrowed by the filters) and the search conditions, if any.
 */
export async function feedBase(
  viewerId: string,
  filter: ThreadFeedFilter,
): Promise<{ base: Prisma.ThreadWhereInput; searching: Awaited<ReturnType<typeof threadSearchConditions>> }> {
  const { categoryKey, authorId, search, format, tagId } = filter;
  const searching = search ? await threadSearchConditions(search) : null;
  // A tag from an address (maybe an old, merged id) leads to the tag now in use; an unknown one finds nothing.
  const tag = tagId ? await resolveTag(tagId) : null;
  const base: Prisma.ThreadWhereInput = {
    // Restricted clinical cases only for members verified by our team.
    ...(await memberThreadWhere(viewerId)),
    // A talk the viewer hid from their own feed stays out of the feed (not off profiles).
    ...(!authorId && { hides: { none: { userId: viewerId } } }),
    ...(categoryKey && { category: { key: categoryKey, active: true } }),
    ...(authorId && { authorId }),
    // MySQL's utf8mb4 collation already ignores case, so "kapha" finds "Kapha".
    AND: [
      ...narrowingConditions(viewerId, filter),
      // Blocked authors always; muted authors and "not interested" talks in feeds.
      ...feedPrivacyConditions(viewerId, { profile: Boolean(authorId) }),
      ...(searching ? [searching.where] : []),
    ],
    ...(format && formatWhere(format)),
    ...(tagId && { tags: { some: { tagId: tag?.id ?? -1 } } }),
  };
  return { base, searching };
}

/**
 * One page of the newest threads: of all, in an active category (a key
 * string, as the feed's pills pass it), by one author, or by the doctors the
 * viewer follows. Pinned talks come first, on the first page only; later
 * pages (`cursor`, from the page before) hold the unpinned talks after it.
 */
export async function listThreadsPage(
  viewerId: string,
  filter: string | null | ThreadFeedFilter = null,
  cursor: string | null = null,
): Promise<ThreadFeedPage> {
  const feedFilter: ThreadFeedFilter =
    typeof filter === "object" && filter !== null ? filter : { categoryKey: filter };
  const { authorId, following, saved } = feedFilter;
  const { base, searching } = await feedBase(viewerId, feedFilter);
  // Admin pins in Dr. Talk, the author's own pins on a profile, none elsewhere.
  const pinField = authorId
    ? "profilePinnedAt"
    : following || saved || searching
      ? null
      : "pinnedAt";
  const after = parseCursor(cursor);
  const select = threadSelect(viewerId);

  const pinned =
    pinField && !after
      ? await db.thread.findMany({
          where: { AND: [base, { [pinField]: { not: null } }] },
          orderBy: [{ [pinField]: "desc" }, { createdAt: "desc" }, { id: "desc" }],
          take: pinnedLimit,
          select,
        })
      : [];
  // A search lists its exact matches first (on the first page only); the later
  // pages hold the other matches, newest first.
  const exactRows = searching && feedFilter.order !== "latest"
    ? await db.thread.findMany({
        where: { AND: [base, searching.exact] },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: pinnedLimit,
        select,
      })
    : [];
  const plain = await db.thread.findMany({
    where: {
      AND: [
        base,
        ...(exactRows.length > 0 ? [{ id: { notIn: exactRows.map((row) => row.id) } }] : []),
        ...(pinField ? [{ [pinField]: null }] : []),
        ...(after
          ? [
              {
                OR: [
                  { createdAt: { lt: after.createdAt } },
                  { createdAt: after.createdAt, id: { lt: after.id } },
                ],
              },
            ]
          : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: threadLimits.page + 1,
    select,
  });
  const more = plain.length > threadLimits.page;
  const page = more ? plain.slice(0, threadLimits.page) : plain;
  const last = page.at(-1);
  return {
    threads: [...pinned, ...(after ? [] : exactRows), ...page].map((row) => toThread(row, viewerId)),
    nextCursor:
      more && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
  };
}

/** The first page of `listThreadsPage`, without the cursor. */
export async function listThreads(
  viewerId: string,
  filter: string | null | ThreadFeedFilter = null,
): Promise<ThreadView[]> {
  return (await listThreadsPage(viewerId, filter)).threads;
}

/** How many pinned talks the first page of a feed shows at most. */
const pinnedLimit = 20;

/** Ids of the newest public talks, newest first (`take` of them). */
async function newestPublicIds(take: number): Promise<number[]> {
  const rows = await db.thread.findMany({
    where: publicThreadWhere,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

/**
 * What a signed-out visitor may see: the newest `visitorGate.fullPosts`
 * public talks in full (with photos, video link and poll; voting needs
 * sign-in), then a few blurred teasers. A teaser carries only the title and
 * the first characters of the text, cut here on the server, so the rest of
 * the talk never reaches the browser. Held, hidden and restricted talks are
 * never included.
 */
export async function visitorFeed(): Promise<{
  full: ThreadView[];
  blurred: BlurredPreview[];
}> {
  const rows = await db.thread.findMany({
    where: publicThreadWhere,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: visitorGate.fullPosts + visitorGate.blurredPosts,
    select: threadSelect(""),
  });
  return {
    full: rows.slice(0, visitorGate.fullPosts).map((row) => toThread(row, "")),
    blurred: rows.slice(visitorGate.fullPosts).map(toBlurred),
  };
}

function toBlurred(row: Pick<ThreadRow, "id" | "title" | "body">): BlurredPreview {
  return {
    id: row.id,
    title: row.title,
    snippet: row.body.slice(0, visitorGate.blurredChars).trimEnd(),
  };
}

/**
 * One talk for a signed-out visitor: in full if it is one of the newest
 * `visitorGate.fullPosts` public talks, otherwise only a blurred teaser.
 * Null if it is not public.
 */
export async function visitorThread(
  id: number,
): Promise<{ kind: "full"; thread: ThreadView } | { kind: "blurred"; preview: BlurredPreview } | null> {
  const row = await db.thread.findFirst({
    where: { id, ...publicThreadWhere },
    select: threadSelect(""),
  });
  if (!row) return null;
  const fullIds = await newestPublicIds(visitorGate.fullPosts);
  return fullIds.includes(id)
    ? { kind: "full", thread: toThread(row, "") }
    : { kind: "blurred", preview: toBlurred(row) };
}

/** True if a signed-out visitor may see this image: it belongs to one of the full public talks. */
export async function isPreviewImage(imageId: number): Promise<boolean> {
  const ids = await newestPublicIds(visitorGate.fullPosts);
  if (ids.length === 0) return false;
  return (
    (await db.threadImage.count({ where: { id: imageId, threadId: { in: ids } } })) > 0
  );
}

/** The viewer of a talk: who they are, and whether they review talks (an admin with the content permission). */
export type Viewer = { id: string; isReviewer?: boolean };

export type ReplyPage = {
  replies: ReplyView[];
  /** Pass to `readReplies` for the next top-level replies; null at the end. */
  nextCursor: string | null;
};

/**
 * A thread with its first page of replies, as `viewerId` sees them. A held
 * talk opens only for its author and for reviewers; anyone else gets null,
 * the same as for a talk that does not exist.
 */
export async function readThread(
  viewerId: string,
  id: number,
  isReviewer = false,
): Promise<({ thread: ThreadView } & ReplyPage) | null> {
  const row = await db.thread.findFirst({
    where: { id, ...(await visibleThreadWhere(viewerId, isReviewer)) },
    select: threadSelect(viewerId),
  });
  if (!row) return null;
  return { thread: toThread(row, viewerId), ...(await readReplyPage(id, null, viewerId)) };
}

/** More replies of a thread, after the page that ended at `cursor`. Null if the thread isn't there. */
export async function readReplies(
  id: number,
  cursor: unknown,
  viewer: Viewer,
): Promise<ReplyPage | null> {
  const thread = await db.thread.findFirst({
    where: { id, ...(await visibleThreadWhere(viewer.id, viewer.isReviewer ?? false)) },
    select: { id: true },
  });
  if (!thread) return null;
  return readReplyPage(id, cursor, viewer.id);
}

const replyCursor = z.coerce.number().int().positive();

/**
 * A page of top-level replies (`threadLimits.replyPage`, oldest first) with
 * the replies under them. Top-level means no parent, or a parent that was
 * deleted. The paging key is the reply id, which grows with time. Hidden
 * replies are read too, only so the replies under them stay hidden (see
 * nestReplies); they are never shown.
 */
async function readReplyPage(
  threadId: number,
  rawCursor: unknown,
  viewerId: string,
): Promise<ReplyPage> {
  const after = replyCursor.safeParse(rawCursor ?? undefined);
  const afterId = after.success ? after.data : 0;
  const tops = await db.$queryRaw<{ id: number }[]>`
    SELECT r.id FROM ThreadReply r
    LEFT JOIN ThreadReply p ON p.id = r.parentId
    WHERE r.threadId = ${threadId} AND r.id > ${afterId}
      AND (r.parentId IS NULL OR p.id IS NULL)
    ORDER BY r.id ASC LIMIT ${threadLimits.replyPage + 1}`;
  const more = tops.length > threadLimits.replyPage;
  const topIds = tops.slice(0, threadLimits.replyPage).map((top) => top.id);
  if (topIds.length === 0) return { replies: [], nextCursor: null };
  const rows = await db.threadReply.findMany({
    where: { threadId, OR: [{ id: { in: topIds } }, { parentId: { in: topIds } }] },
    orderBy: { id: "asc" },
    take: threadLimits.replyPage * 20,
    select: {
      id: true,
      parentId: true,
      hidden: true,
      body: true,
      createdAt: true,
      author: authorSelect,
      media: { orderBy: { position: "asc" }, select: { id: true, contentType: true } },
    },
  });
  // Replies by members the viewer blocked disappear (with the answers under them).
  const blocked = new Set(
    (await db.userBlock.findMany({ where: { blockerId: viewerId }, select: { blockedId: true } })).map(
      (row) => row.blockedId,
    ),
  );
  return {
    replies: nestReplies(rows.map((row) => (blocked.has(row.author.id) ? { ...row, hidden: true } : row))),
    nextCursor: more ? String(topIds.at(-1)) : null,
  };
}

type ReplyRow = {
  id: number;
  parentId: number | null;
  hidden: boolean;
  body: string;
  createdAt: Date;
  author: AuthorRow;
  media: { id: number; contentType: string }[];
};

/**
 * Groups the visible replies under the reply they answer, one level deep.
 * A nested reply whose parent is hidden stays hidden with it; one whose
 * parent was deleted (its author's account went) moves up to the top level.
 */
function nestReplies(rows: ReplyRow[]): ReplyView[] {
  const top: ReplyView[] = [];
  const byId = new Map<number, ReplyView>();
  const hidden = new Set(rows.filter((row) => row.hidden).map((row) => row.id));
  for (const row of rows) {
    if (row.hidden || (row.parentId !== null && hidden.has(row.parentId)))
      continue;
    const view: ReplyView = {
      id: row.id,
      body: row.body,
      author: toAuthor(row.author),
      createdAt: row.createdAt.toISOString(),
      media: row.media.map((item) => ({
        id: item.id,
        kind: isVideoType(item.contentType) ? ("video" as const) : ("image" as const),
      })),
      replies: [],
    };
    const parent = row.parentId === null ? undefined : byId.get(row.parentId);
    if (parent) {
      parent.replies.push(view);
    } else {
      top.push(view);
      byId.set(row.id, view);
    }
  }
  return top;
}

export type ThreadResult<T = object> =
  | ({ ok: true } & T)
  | {
      ok: false;
      error: "forbidden" | "notFound" | "invalid" | "closed";
      fieldErrors?: Record<string, string>;
    };

// Blank choices are dropped, so a form with six boxes and three filled in
// makes a three-choice poll.
const pollOptions = z
  .array(z.string().trim().max(pollLimits.option, copy.errors.pollOption))
  .max(pollLimits.max, copy.errors.pollCount)
  .transform((list) => list.filter(Boolean))
  .refine((list) => list.length >= pollLimits.min, copy.errors.pollCount)
  .refine(
    (list) =>
      new Set(list.map((option) => option.toLowerCase())).size === list.length,
    copy.errors.pollDuplicate,
  );

/** The tag ids a post came with (the form's `tagIds`), if any; checked by validateTagIds. */
function readTagIds(input: unknown): unknown {
  return typeof input === "object" && input !== null && "tagIds" in input
    ? (input as { tagIds?: unknown }).tagIds
    : undefined;
}

const newThread = z.object({
  categoryId: z.coerce
    .number({ error: copy.errors.category })
    .int(copy.errors.category)
    .positive(copy.errors.category),
  title: z
    .string()
    .trim()
    .min(3, copy.errors.title)
    .max(threadLimits.title, copy.errors.title),
  body: z
    .string()
    .trim()
    .min(10, copy.errors.body)
    .max(threadLimits.body, copy.errors.body),
  pollOptions: pollOptions.optional(),
  /** A link to share (YouTube, Instagram or any web address); replaces images. */
  link: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
});

/** The "Clinical case" checkbox of the form: on, true or "true". */
function readClinicalCase(input: unknown): boolean {
  if (typeof input !== "object" || input === null || !("clinicalCase" in input)) return false;
  const value = (input as { clinicalCase?: unknown }).clinicalCase;
  return value === true || value === "on" || value === "true";
}

export type CreateThreadOptions = {
  /** One video (MP4 or WebM) uploaded with the post; its real type is read from its bytes. */
  video?: Uint8Array;
  /**
   * Where to run the follower notifications. A request handler passes
   * Next's `after`, so the post doesn't wait for them; without it they are
   * sent before `createThread` returns.
   */
  runAfter?: (task: () => Promise<unknown>) => void;
};

/**
 * Starts a thread. `images` are the raw files the member attached; each one's
 * real type and size are checked from its bytes before anything is saved.
 * The member's capabilities are read from the database: a text post needs
 * `text`, photos or a video link need `media`, a poll needs `poll`. A
 * member without the right gets "forbidden", whatever the form or API said.
 */
export async function createThread(
  userId: string,
  input: unknown,
  images: Uint8Array[] = [],
  hooks: CreateThreadOptions = {},
): Promise<ThreadResult<{ id: number; status: ThreadStatus; reason: string | null }>> {
  const capabilities = await getCapabilitiesFor(userId);
  if (!capabilities.text) return { ok: false, error: "forbidden" };
  const parsed = newThread.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "invalid",
      fieldErrors: firstErrors(parsed.error),
    };
  const video = hooks.video && hooks.video.byteLength > 0 ? hooks.video : undefined;
  if (
    (!capabilities.media && (images.length > 0 || video || parsed.data.link)) ||
    (!capabilities.poll && parsed.data.pollOptions)
  ) {
    return { ok: false, error: "forbidden" };
  }
  if (images.length > threadImageUpload.maxCount) {
    return {
      ok: false,
      error: "invalid",
      fieldErrors: { images: copy.errors.imageCount },
    };
  }
  if (video && (images.length > 0 || parsed.data.link)) {
    return { ok: false, error: "invalid", fieldErrors: { video: copy.errors.videoAndOther } };
  }
  const files: { key: string; contentType: string; bytes: Uint8Array }[] = [];
  if (video) {
    const checked = checkUpload(video, threadVideoUpload);
    if (!checked.ok) {
      const message = checked.error === "tooLarge" ? copy.errors.videoTooLarge : copy.errors.videoType;
      return { ok: false, error: "invalid", fieldErrors: { video: message } };
    }
    files.push({
      key: newFileKey("threads", userId, checked.extension),
      contentType: checked.contentType,
      bytes: video,
    });
  }
  for (const bytes of images) {
    const checked = checkUpload(bytes, threadImageUpload);
    if (!checked.ok) {
      const message =
        checked.error === "tooLarge"
          ? copy.errors.imageTooLarge
          : copy.errors.imageType;
      return { ok: false, error: "invalid", fieldErrors: { images: message } };
    }
    files.push({
      key: newFileKey("threads", userId, checked.extension),
      contentType: checked.contentType,
      bytes,
    });
  }

  const chosenTags = await validateTagIds(readTagIds(input));
  if (!chosenTags.ok) {
    return { ok: false, error: "invalid", fieldErrors: { tags: chosenTags.error } };
  }
  const category = await db.threadCategory.findFirst({
    where: { id: parsed.data.categoryId, active: true },
    select: { id: true, key: true },
  });
  if (!category) {
    return {
      ok: false,
      error: "invalid",
      fieldErrors: { categoryId: copy.errors.category },
    };
  }
  // "Clinical case" is for the two clinical topics, and for members who may open such cases.
  const clinicalCase = readClinicalCase(input);
  if (clinicalCase) {
    if (!(clinicalCaseTopicKeys as readonly string[]).includes(category.key)) {
      return { ok: false, error: "invalid", fieldErrors: { clinicalCase: copy.errors.clinicalTopic } };
    }
    if (!(await canOpenRestricted(userId))) return { ok: false, error: "forbidden" };
  }

  const { pollOptions: options, link: rawLink, ...thread } = parsed.data;
  // A talk has a link or images, not both: the link's thumbnail is its picture.
  let linkUrl: string | null = null;
  let linkTitle: string | null = null;
  if (rawLink) {
    linkUrl = normalizeLink(rawLink);
    if (!linkUrl) {
      return {
        ok: false,
        error: "invalid",
        fieldErrors: { link: copy.errors.link },
      };
    }
    if (files.length > 0) {
      return {
        ok: false,
        error: "invalid",
        fieldErrors: { link: copy.errors.linkAndImages },
      };
    }
    // The server visits the member's link, so these visits are limited per
    // member. Over the limit the link is still posted, just without a preview.
    const preview = (await hitRateLimit(rateLimitRules.linkPreviewPerUser, userId)).allowed
      ? await fetchLinkPreview(linkUrl)
      : { title: null, image: null };
    linkTitle = preview.title;
    if (preview.image) {
      files.push({
        key: newFileKey("threads", userId, preview.image.extension),
        contentType: preview.image.contentType,
        bytes: preview.image.bytes,
      });
    }
  }
  try {
    // Files first, then the rows that point at them; if the rows fail, the
    // files are removed again.
    for (const file of files) await getStorage().put(file.key, file.bytes);
    const row = await db.thread.create({
      data: {
        ...thread,
        linkUrl,
        linkTitle,
        visibility: clinicalCase ? "restricted" : "public",
        authorId: userId,
        ...(options && {
          pollOptions: {
            create: options.map((label, position) => ({ label, position })),
          },
        }),
        ...(chosenTags.tags.length > 0 && {
          tags: { create: chosenTags.tags.map((chosen, position) => ({ tagId: chosen.id, position })) },
        }),
        ...(files.length > 0 && {
          images: {
            create: files.map((file, position) => ({
              fileKey: file.key,
              contentType: file.contentType,
              position,
            })),
          },
        }),
      },
      select: { id: true, status: true, statusReason: true },
    });
    // Followers hear about it in their notifications. Never throws.
    const tellFollowers = () =>
      notifyFollowersOfThread(userId, row.id, thread.title, undefined, clinicalCase);
    if (hooks.runAfter) hooks.runAfter(tellFollowers);
    else await tellFollowers();
    return { ok: true, id: row.id, status: row.status, reason: row.statusReason };
  } catch (error) {
    await deleteFilesQuietly(files.map((file) => file.key));
    throw error;
  }
}

/**
 * A thread image for a signed-in member; null if the id is wrong, its thread
 * is hidden, or it is held and the viewer is neither its author nor a
 * reviewer. Without a viewer (a signed-out preview) only public talks count.
 */
export async function findViewableThreadImage(
  id: number,
  viewer?: Viewer,
): Promise<{ key: string; contentType: string } | null> {
  const image = await db.threadImage.findFirst({
    where: {
      id,
      thread: viewer
        ? await visibleThreadWhere(viewer.id, viewer.isReviewer ?? false)
        : publicThreadWhere,
    },
    select: { fileKey: true, contentType: true },
  });
  return image && { key: image.fileKey, contentType: image.contentType };
}

/**
 * A reply's photo or video for a signed-in member; null if the id is wrong,
 * the reply is hidden, or the viewer may not open its thread (hidden, held or
 * a restricted case they are not verified for).
 */
export async function findViewableReplyMedia(
  id: number,
  viewer: Viewer,
): Promise<{ key: string; contentType: string } | null> {
  const media = await db.threadReplyMedia.findFirst({
    where: {
      id,
      reply: {
        hidden: false,
        // Not from a member the viewer blocked.
        author: { blockedBy: { none: { blockerId: viewer.id } } },
        thread: await visibleThreadWhere(viewer.id, viewer.isReviewer ?? false),
      },
    },
    select: { fileKey: true, contentType: true },
  });
  return media && { key: media.fileKey, contentType: media.contentType };
}

const newReply = z.object({
  body: z
    .string()
    .trim()
    .min(1, copy.errors.reply)
    .max(threadLimits.reply, copy.errors.reply),
  /** The reply being answered; absent for a reply to the thread itself. */
  parentId: z.coerce.number().int().positive().optional(),
});

/**
 * Replies to a thread, or (with `parentId`) to one of its replies. Replies
 * nest one level deep, as on Instagram: answering a nested reply files the
 * answer under the same top-level reply.
 */
export type ReplyMediaInput = {
  /** Up to `replyMediaUpload.maxPhotos` images, checked from their bytes. */
  images?: Uint8Array[];
  /** Or one video (MP4 or WebM), checked from its bytes. */
  video?: Uint8Array;
};

export async function addReply(
  userId: string,
  threadId: number,
  input: unknown,
  media: ReplyMediaInput = {},
): Promise<ThreadResult> {
  const capabilities = await getCapabilitiesFor(userId);
  if (!capabilities.comment) return { ok: false, error: "forbidden" };
  const images = media.images ?? [];
  const video = media.video && media.video.byteLength > 0 ? media.video : undefined;
  // Only roles with the media right attach photos or videos, whatever the form said.
  if ((images.length > 0 || video) && !capabilities.media) return { ok: false, error: "forbidden" };
  const parsed = newReply.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "invalid",
      fieldErrors: firstErrors(parsed.error),
    };
  if (images.length > replyMediaUpload.maxPhotos || (video && images.length > 0)) {
    return { ok: false, error: "invalid", fieldErrors: { media: copy.errors.replyMediaCount } };
  }
  const files: { key: string; contentType: string; bytes: Uint8Array }[] = [];
  for (const bytes of images) {
    const checked = checkUpload(bytes, threadImageUpload);
    if (!checked.ok) {
      const message = checked.error === "tooLarge" ? copy.errors.imageTooLarge : copy.errors.imageType;
      return { ok: false, error: "invalid", fieldErrors: { media: message } };
    }
    files.push({ key: newFileKey("replies", userId, checked.extension), contentType: checked.contentType, bytes });
  }
  if (video) {
    const checked = checkUpload(video, threadVideoUpload);
    if (!checked.ok) {
      const message = checked.error === "tooLarge" ? copy.errors.videoTooLarge : copy.errors.videoType;
      return { ok: false, error: "invalid", fieldErrors: { media: message } };
    }
    files.push({ key: newFileKey("replies", userId, checked.extension), contentType: checked.contentType, bytes: video });
  }
  const thread = await db.thread.findFirst({
    where: { id: threadId, ...(await memberThreadWhere(userId)) },
    select: { id: true, commentsClosed: true, authorId: true },
  });
  if (!thread) return { ok: false, error: "notFound" };
  // A blocked member meets only the generic refusal, never a reason.
  if (thread.authorId !== userId && (await isBlockedBy(thread.authorId, userId))) {
    return { ok: false, error: "forbidden" };
  }
  if (thread.commentsClosed) return { ok: false, error: "closed" };
  let parentId: number | null = null;
  /** Whose reply is being answered, to tell them. */
  let answeredAuthorId: string | null = null;
  if (parsed.data.parentId) {
    const parent = await db.threadReply.findFirst({
      where: { id: parsed.data.parentId, threadId, hidden: false },
      select: { id: true, parentId: true, authorId: true },
    });
    if (!parent) return { ok: false, error: "notFound" };
    if (parent.authorId !== userId && (await isBlockedBy(parent.authorId, userId))) {
      return { ok: false, error: "forbidden" };
    }
    parentId = parent.id;
    answeredAuthorId = parent.authorId;
    // Answering a nested reply files the answer under its top-level reply,
    // unless that one was deleted (then the nested reply shows at the top).
    if (parent.parentId !== null) {
      const top = await db.threadReply.findFirst({
        where: { id: parent.parentId, threadId },
        select: { id: true },
      });
      if (top) parentId = top.id;
    }
  }
  try {
    // Files first, then the rows that point at them; if the row fails, the files go again.
    for (const file of files) await getStorage().put(file.key, file.bytes);
    await db.threadReply.create({
      data: {
        threadId,
        parentId,
        authorId: userId,
        body: parsed.data.body,
        ...(files.length > 0 && {
          media: {
            create: files.map((file, position) => ({
              fileKey: file.key,
              contentType: file.contentType,
              position,
            })),
          },
        }),
      },
    });
  } catch (error) {
    await deleteFilesQuietly(files.map((file) => file.key));
    throw error;
  }
  // The talk's author, and whoever was answered, hear about it. Never throws.
  await notifyReply({
    threadId,
    replierId: userId,
    answeredAuthorId,
    body: parsed.data.body,
  });
  return { ok: true };
}

/** May this user like threads? Any signed-in member, read fresh from the database. */
export async function canLike(userId: string): Promise<boolean> {
  return Boolean(
    await db.user.findUnique({ where: { id: userId }, select: { id: true } }),
  );
}

/** Likes the thread, or removes the like if there already is one. Open to every member. */
export async function toggleLike(
  userId: string,
  threadId: number,
): Promise<ThreadResult<{ liked: boolean }>> {
  if (!(await canLike(userId))) return { ok: false, error: "forbidden" };
  const thread = await db.thread.findFirst({
    where: { id: threadId, ...(await memberThreadWhere(userId)) },
    select: { id: true },
  });
  if (!thread) return { ok: false, error: "notFound" };
  const key = { threadId_userId: { threadId, userId } };
  const existing = await db.threadLike.findUnique({ where: key });
  if (existing) {
    await db.threadLike.delete({ where: key });
    return { ok: true, liked: false };
  }
  await db.threadLike.create({ data: { threadId, userId } });
  return { ok: true, liked: true };
}

/**
 * Saves a talk to the member's "Saved" list, or removes it. Open to every
 * member, and private to them. The intent is explicit (not a toggle), so a
 * double tap can't undo itself.
 */
export async function setSaved(
  userId: string,
  threadId: number,
  save: boolean,
): Promise<ThreadResult<{ saved: boolean }>> {
  if (!(await canLike(userId))) return { ok: false, error: "forbidden" };
  if (!save) {
    await db.threadSave.deleteMany({ where: { threadId, userId } });
    return { ok: true, saved: false };
  }
  const thread = await db.thread.findFirst({
    where: { id: threadId, ...(await memberThreadWhere(userId)) },
    select: { id: true },
  });
  if (!thread) return { ok: false, error: "notFound" };
  await db.threadSave.upsert({
    where: { threadId_userId: { threadId, userId } },
    create: { threadId, userId },
    update: {},
  });
  return { ok: true, saved: true };
}

/**
 * Votes in a thread's poll. Open to every signed-in member, like likes.
 * Choosing another option moves the vote; choosing the same one removes it.
 */
export async function votePoll(
  userId: string,
  threadId: number,
  optionId: number,
): Promise<ThreadResult<{ optionId: number | null }>> {
  if (!(await canLike(userId))) return { ok: false, error: "forbidden" };
  const option = await db.threadPollOption.findFirst({
    where: { id: optionId, threadId, thread: await memberThreadWhere(userId) },
    select: { id: true },
  });
  if (!option) return { ok: false, error: "notFound" };
  const key = { threadId_userId: { threadId, userId } };
  const existing = await db.threadPollVote.findUnique({
    where: key,
    select: { optionId: true },
  });
  if (existing?.optionId === optionId) {
    await db.threadPollVote.delete({ where: key });
    return { ok: true, optionId: null };
  }
  await db.threadPollVote.upsert({
    where: key,
    create: { threadId, userId, optionId },
    update: { optionId },
  });
  return { ok: true, optionId };
}

function firstErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues)
    out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/**
 * Pins a talk to the top of Dr. Talk for everyone, or takes the pin off. The
 * caller (a server action) has already checked that the user is an admin.
 */
export async function setAdminPin(
  threadId: number,
  pinned: boolean,
): Promise<ThreadResult> {
  const result = await db.thread.updateMany({
    where: { id: threadId, ...publicThreadWhere },
    data: { pinnedAt: pinned ? new Date() : null },
  });
  return result.count > 0 ? { ok: true } : { ok: false, error: "notFound" };
}

/**
 * Pins one of the author's own talks to the top of their profile (up to
 * `profilePinLimit` at a time), or takes the pin off. Only the author may.
 */
export async function setProfilePin(
  userId: string,
  threadId: number,
  pinned: boolean,
): Promise<ThreadResult> {
  const thread = await db.thread.findFirst({
    where: { id: threadId, authorId: userId, ...publishedThreadWhere },
    select: { id: true, profilePinnedAt: true },
  });
  if (!thread) return { ok: false, error: "notFound" };
  if (pinned && !thread.profilePinnedAt) {
    const count = await db.thread.count({
      where: { authorId: userId, ...publishedThreadWhere, profilePinnedAt: { not: null } },
    });
    if (count >= profilePinLimit) {
      return {
        ok: false,
        error: "invalid",
        fieldErrors: { pin: copy.errors.pinLimit },
      };
    }
  }
  await db.thread.update({
    where: { id: threadId },
    data: { profilePinnedAt: pinned ? (thread.profilePinnedAt ?? new Date()) : null },
  });
  return { ok: true };
}

/**
 * Deletes a talk with its replies, likes, poll and images. Only the author or
 * an admin may. `isAdmin` comes from the caller's checked session. An admin
 * deleting someone else's talk is written to the admin log.
 */
export async function deleteThread(
  userId: string,
  isAdmin: boolean,
  threadId: number,
): Promise<ThreadResult> {
  const thread = await db.thread.findUnique({
    where: { id: threadId },
    select: {
      id: true,
      authorId: true,
      title: true,
      images: { select: { fileKey: true } },
      replies: { select: { media: { select: { fileKey: true } } } },
    },
  });
  if (!thread) return { ok: false, error: "notFound" };
  const isAuthor = thread.authorId === userId;
  if (!isAuthor && !isAdmin) return { ok: false, error: "forbidden" };
  await db.$transaction(async (tx) => {
    await tx.thread.delete({ where: { id: threadId } });
    if (!isAuthor) {
      await logAdminAction(tx, {
        actorId: userId,
        action: "thread.delete",
        resource: "Thread",
        resourceId: threadId,
        note: `Deleted "${thread.title}" by ${thread.authorId}`,
      });
    }
  });
  await deleteFilesQuietly([
    ...thread.images.map((image) => image.fileKey),
    ...thread.replies.flatMap((reply) => reply.media.map((item) => item.fileKey)),
  ]);
  return { ok: true };
}

/** Hides a talk from the member's own feed. Others still see it. */
export async function hideThread(userId: string, threadId: number): Promise<ThreadResult> {
  const thread = await db.thread.findFirst({ where: { id: threadId, ...(await memberThreadWhere(userId)) }, select: { id: true } });
  if (!thread) return { ok: false, error: "notFound" };
  await db.threadHide.upsert({
    where: { threadId_userId: { threadId, userId } },
    create: { threadId, userId },
    update: {},
  });
  return { ok: true };
}

const reportInput = z.object({
  reason: z.enum(reportReasons),
  /** Optional note for the reviewers; blank counts as none. */
  context: z
    .string()
    .trim()
    .max(reportContextMax)
    .optional()
    .transform((value) => (value ? value : null)),
});

/**
 * Sends a talk to the reviewers, privately: the reporter is never shown to
 * the talk's author. One report per member per talk; reporting again changes
 * the reason and note. A report only queues the talk for a reviewer. Report
 * volume never hides or removes anything by itself.
 */
export async function reportThread(
  userId: string,
  threadId: number,
  reason: string,
  context?: string,
): Promise<ThreadResult> {
  if (!(await canLike(userId))) return { ok: false, error: "forbidden" };
  const parsed = reportInput.safeParse({ reason, context });
  if (!parsed.success) {
    return { ok: false, error: "invalid", fieldErrors: { reason: copy.errors.generic } };
  }
  const thread = await db.thread.findFirst({ where: { id: threadId, ...(await memberThreadWhere(userId)) }, select: { id: true } });
  if (!thread) return { ok: false, error: "notFound" };
  await db.threadReport.upsert({
    where: { threadId_reporterId: { threadId, reporterId: userId } },
    create: { threadId, reporterId: userId, ...parsed.data },
    // A report a moderator had closed counts again when the member reports again.
    update: { ...parsed.data, status: "open", resolvedAt: null, resolvedById: null },
  });
  return { ok: true };
}

/** Sends a reply to the reviewers. Same rules as `reportThread`. */
export async function reportReply(
  userId: string,
  replyId: number,
  reason: string,
  context?: string,
): Promise<ThreadResult> {
  if (!(await canLike(userId))) return { ok: false, error: "forbidden" };
  const parsed = reportInput.safeParse({ reason, context });
  if (!parsed.success) {
    return { ok: false, error: "invalid", fieldErrors: { reason: copy.errors.generic } };
  }
  const reply = await db.threadReply.findFirst({
    where: { id: replyId, hidden: false, thread: await memberThreadWhere(userId) },
    select: { id: true },
  });
  if (!reply) return { ok: false, error: "notFound" };
  await db.threadReplyReport.upsert({
    where: { replyId_reporterId: { replyId, reporterId: userId } },
    create: { replyId, reporterId: userId, ...parsed.data },
    update: { ...parsed.data, status: "open", resolvedAt: null, resolvedById: null },
  });
  return { ok: true };
}

/**
 * The author closes comments on their own talk, or opens them again. Replies
 * already there stay readable; `addReply` refuses new ones while it is closed.
 */
export async function setCommentsClosed(
  userId: string,
  threadId: number,
  closed: boolean,
): Promise<ThreadResult> {
  const result = await db.thread.updateMany({
    where: { id: threadId, authorId: userId, ...publishedThreadWhere },
    data: { commentsClosed: closed },
  });
  return result.count > 0 ? { ok: true } : { ok: false, error: "notFound" };
}

/** Talks of this author that are held or withdrawn, newest first (the notice above their feed). */
export async function listMyHeldThreads(
  userId: string,
): Promise<{ id: number; title: string; status: HeldView["status"]; reason: string | null }[]> {
  const rows = await db.thread.findMany({
    where: { authorId: userId, hidden: false, status: { in: ["under_review", "changes_needed", "not_published"] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 10,
    select: { id: true, title: true, status: true, statusReason: true },
  });
  return rows.flatMap((row) =>
    row.status === "published" || row.status === "withdrawn"
      ? []
      : [{ id: row.id, title: row.title, status: row.status, reason: row.statusReason }],
  );
}

const editHeld = z.object({
  title: z.string().trim().min(3, copy.errors.title).max(threadLimits.title, copy.errors.title),
  body: z.string().trim().min(10, copy.errors.body).max(threadLimits.body, copy.errors.body),
});

/**
 * The author's "Edit Post" on a held talk: new heading and text, sent back to
 * the reviewers ("Under review") with the earlier reason cleared. Only for a
 * talk under review or needing changes; a decision of "Not published" is
 * answered with an appeal instead.
 */
export async function editHeldThread(
  userId: string,
  threadId: number,
  input: unknown,
): Promise<ThreadResult> {
  const parsed = editHeld.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "invalid", fieldErrors: firstErrors(parsed.error) };
  }
  const result = await db.thread.updateMany({
    where: {
      id: threadId,
      authorId: userId,
      hidden: false,
      status: { in: ["under_review", "changes_needed"] },
    },
    data: { ...parsed.data, status: "under_review", statusReason: null },
  });
  return result.count > 0 ? { ok: true } : { ok: false, error: "notFound" };
}

/** The author's "Withdraw Post": a held talk is taken back and stays private. */
export async function withdrawThread(userId: string, threadId: number): Promise<ThreadResult> {
  const result = await db.$transaction(async (tx) => {
    const { count } = await tx.thread.updateMany({
      where: {
        id: threadId,
        authorId: userId,
        status: { in: ["under_review", "changes_needed", "not_published"] },
      },
      data: { status: "withdrawn", statusReason: null },
    });
    if (count > 0) {
      await tx.threadReview.create({
        data: { threadId, reviewerId: null, decision: "withdrawn", reason: copy.held.withdrawnLog },
      });
    }
    return count;
  });
  return result > 0 ? { ok: true } : { ok: false, error: "notFound" };
}

const appealInput = z
  .string()
  .trim()
  .min(10, copy.errors.appeal)
  .max(moderationLimits.appeal, copy.errors.appeal);

/** The author's one appeal of a "Not published" decision, with their reasons. */
export async function appealThread(
  userId: string,
  threadId: number,
  text: unknown,
): Promise<ThreadResult> {
  const parsed = appealInput.safeParse(text);
  if (!parsed.success) {
    return { ok: false, error: "invalid", fieldErrors: { appeal: copy.errors.appeal } };
  }
  // appealText: null makes it once only, even for two taps at the same time.
  const result = await db.thread.updateMany({
    where: { id: threadId, authorId: userId, status: "not_published", appealText: null },
    data: { appealText: parsed.data, appealStatus: "pending" },
  });
  return result.count > 0 ? { ok: true } : { ok: false, error: "notFound" };
}
