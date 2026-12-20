import "server-only";
import { z } from "zod";
import {
  canWriteThreads,
  encodeCursor,
  parseCursor,
  pollLimits,
  linkHost,
  normalizeLink,
  profilePinLimit,
  reportReasons,
  threadImageUpload,
  threadLimits,
  type PollView,
  type ThreadFormat,
  type ReplyView,
  type ThreadCategoryView,
  type ThreadView,
} from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { logAdminAction } from "@/server/admin/audit";
import type { Prisma } from "@/generated/prisma/client";
import { rateLimitRules } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { db } from "@/server/db";
import { deleteFilesQuietly, getStorage, newFileKey } from "@/server/storage";
import { checkUpload } from "@/server/storage/files";
import { notifyFollowersOfThread } from "@/server/threads/follows";
import { fetchLinkPreview } from "@/server/threads/link-preview";
import { autoHideIfReported } from "@/server/threads/auto-hide";
import { notifyReply } from "@/server/threads/reply-notify";

// Dr. Talk threads: a feed that signed-in users read and like, and approved
// doctors write. Every write checks the writer from the database (not the
// session cookie), and the author is always the session's user id, never the
// form's.

const authorSelect = {
  select: {
    id: true,
    name: true,
    verificationStatus: true,
    userType: { select: { key: true } },
  },
} as const;

type AuthorRow = {
  id: string;
  name: string;
  verificationStatus: "none" | "pending" | "approved" | "rejected";
  userType: { key: string };
};

export const toAuthor = (row: AuthorRow) => ({
  id: row.id,
  name: row.name,
  isDoctor: canWriteThreads({
    userTypeKey: row.userType.key,
    verificationStatus: row.verificationStatus,
  }),
});

/** May this user post and reply? Read fresh from the database. */
export async function canWrite(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { verificationStatus: true, userType: { select: { key: true } } },
  });
  return Boolean(
    user &&
    canWriteThreads({
      userTypeKey: user.userType.key,
      verificationStatus: user.verificationStatus,
    }),
  );
}

/** Active categories in admin order: the composer's choices and the feed's filters. */
export async function listThreadCategories(): Promise<ThreadCategoryView[]> {
  return db.threadCategory.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, key: true, name: true },
  });
}

type ThreadRow = {
  id: number;
  authorId: string;
  category: { key: string; name: string; active: boolean } | null;
  title: string;
  body: string;
  createdAt: Date;
  author: AuthorRow & { followers: { followerId: string }[] };
  _count: { replies: number; likes: number };
  likes: { userId: string }[];
  saves: { userId: string }[];
  pollOptions: { id: number; label: string; _count: { votes: number } }[];
  pollVotes: { optionId: number }[];
  images: { id: number }[];
  linkUrl: string | null;
  linkTitle: string | null;
  pinnedAt: Date | null;
  profilePinnedAt: Date | null;
};

const threadSelect = (viewerId: string) =>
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
    saves: { where: { userId: viewerId }, select: { userId: true } },
    pollOptions: {
      orderBy: { position: "asc" },
      select: { id: true, label: true, _count: { select: { votes: true } } },
    },
    pollVotes: { where: { userId: viewerId }, select: { optionId: true } },
    images: { orderBy: { position: "asc" }, select: { id: true } },
    linkUrl: true,
    linkTitle: true,
    pinnedAt: true,
    profilePinnedAt: true,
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

const toThread = (row: ThreadRow, viewerId: string): ThreadView => ({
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
  images: row.images.map((image) => image.id),
  link: row.linkUrl
    ? { url: row.linkUrl, title: row.linkTitle, host: linkHost(row.linkUrl) }
    : null,
  pinned: row.pinnedAt !== null,
  profilePinned: row.profilePinnedAt !== null,
});

/** Which threads a feed shows besides the newest of all. */
export type ThreadFeedFilter = {
  /** Only this active category. */
  categoryKey?: string | null;
  /** Only threads by this author (their profile). */
  authorId?: string;
  /** Only threads by the doctors the viewer follows (the "Following" pill). */
  following?: boolean;
  /** Only threads the viewer saved (the "Saved" pill). */
  saved?: boolean;
  /** Words to find in the title or details ("Search discussions"). */
  search?: string | null;
  /** Only one kind of talk: text, photo, video link or poll ("All formats"). */
  format?: ThreadFormat | null;
};

/** The database condition for one format of talk (see ThreadFormat). */
function formatWhere(format: ThreadFormat) {
  switch (format) {
    case "poll":
      return { pollOptions: { some: {} } };
    case "video":
      return { linkUrl: { not: null } };
    case "photo":
      return { linkUrl: null, images: { some: {} }, pollOptions: { none: {} } };
    case "text":
      return { linkUrl: null, images: { none: {} }, pollOptions: { none: {} } };
  }
}

/** Longest list of matches the full-text index hands back for one search. */
const searchMatchLimit = 2000;

/**
 * The database condition for the feed's search words. Words of three letters
 * or more go through the FULLTEXT index on title and details (each must
 * match, as a word beginning); shorter words are not indexed by MySQL, so
 * they match inside the title only. Case is ignored.
 */
async function searchWhere(search: string): Promise<Prisma.ThreadWhereInput> {
  const words = search
    // Split where MySQL's tokenizer does (any punctuation), so "pre-op" is
    // two words, as it is in the index.
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (words.length === 0) return { title: { contains: search.trim() } };
  const long = words.filter((word) => [...word].length >= 3);
  const short = words.filter((word) => [...word].length < 3);
  const where: Prisma.ThreadWhereInput[] = short.map((word) => ({
    title: { contains: word },
  }));
  if (long.length > 0) {
    const query = long.map((word) => `+${word}*`).join(" ");
    const matches = await db.$queryRaw<{ id: number }[]>`
      SELECT id FROM Thread
      WHERE MATCH(title, body) AGAINST (${query} IN BOOLEAN MODE)
      ORDER BY id DESC LIMIT ${searchMatchLimit}`;
    where.push({ id: { in: matches.map((match) => match.id) } });
  }
  return { AND: where };
}

export type ThreadFeedPage = {
  threads: ThreadView[];
  /** Pass to the next call for the following page; null on the last page. */
  nextCursor: string | null;
};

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
  const { categoryKey, authorId, following, saved, search, format }: ThreadFeedFilter =
    typeof filter === "object" && filter !== null
      ? filter
      : { categoryKey: filter };
  const base: Prisma.ThreadWhereInput = {
    hidden: false,
    // A talk the viewer hid from their own feed stays out of the feed (not off profiles).
    ...(!authorId && { hides: { none: { userId: viewerId } } }),
    ...(categoryKey && { category: { key: categoryKey, active: true } }),
    ...(authorId && { authorId }),
    ...(following && {
      author: { followers: { some: { followerId: viewerId } } },
    }),
    ...(saved && { saves: { some: { userId: viewerId } } }),
    // MySQL's utf8mb4 collation already ignores case, so "kapha" finds "Kapha".
    ...(search && (await searchWhere(search))),
    ...(format && formatWhere(format)),
  };
  // Admin pins in Dr. Talk, the author's own pins on a profile, none elsewhere.
  const pinField = authorId
    ? "profilePinnedAt"
    : following || saved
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
  const plain = await db.thread.findMany({
    where: {
      AND: [
        base,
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
    threads: [...pinned, ...page].map((row) => toThread(row, viewerId)),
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

/** The id of the newest visible thread: the only one a signed-out visitor sees in full. */
async function newestThreadId(): Promise<number | null> {
  const row = await db.thread.findFirst({
    where: { hidden: false },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true },
  });
  return row?.id ?? null;
}

/**
 * What a signed-out visitor may see: the newest thread, with the body cut
 * short on the server, plus its photos, video and poll (voting still needs
 * sign-in). Any other thread comes without media. The rest of the page is a
 * blurred placeholder, so nothing else reaches the browser.
 */
export async function previewThread(id?: number): Promise<ThreadView | null> {
  const row = await db.thread.findFirst({
    where: { hidden: false, ...(id ? { id } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: threadSelect(""),
  });
  if (!row) return null;
  const thread = toThread(row, "");
  const cut = thread.body.length > threadLimits.previewChars;
  const showMedia = !id || (await newestThreadId()) === row.id;
  return {
    ...thread,
    body: cut
      ? `${thread.body.slice(0, threadLimits.previewChars).trimEnd()}…`
      : thread.body,
    poll: showMedia ? thread.poll : null,
    images: showMedia ? thread.images : [],
    likedByMe: false,
  };
}

/** True if a signed-out visitor may see this image: it belongs to the newest visible thread. */
export async function isPreviewImage(imageId: number): Promise<boolean> {
  const newest = await newestThreadId();
  if (newest === null) return false;
  return (
    (await db.threadImage.count({ where: { id: imageId, threadId: newest } })) > 0
  );
}

export type ReplyPage = {
  replies: ReplyView[];
  /** Pass to `readReplies` for the next top-level replies; null at the end. */
  nextCursor: string | null;
};

/** A thread (not hidden) with its first page of replies, as `viewerId` sees them. */
export async function readThread(
  viewerId: string,
  id: number,
): Promise<({ thread: ThreadView } & ReplyPage) | null> {
  const row = await db.thread.findFirst({
    where: { id, hidden: false },
    select: threadSelect(viewerId),
  });
  if (!row) return null;
  return { thread: toThread(row, viewerId), ...(await readReplyPage(id, null)) };
}

/** More replies of a thread, after the page that ended at `cursor`. Null if the thread isn't there. */
export async function readReplies(
  id: number,
  cursor: unknown,
): Promise<ReplyPage | null> {
  const thread = await db.thread.findFirst({
    where: { id, hidden: false },
    select: { id: true },
  });
  if (!thread) return null;
  return readReplyPage(id, cursor);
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
    },
  });
  return {
    replies: nestReplies(rows),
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
      error: "forbidden" | "notFound" | "invalid";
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

export type CreateThreadOptions = {
  /**
   * Where to run the follower notifications. A request handler passes
   * Next's `after`, so the post doesn't wait for them; without it they are
   * sent before `createThread` returns.
   */
  runAfter?: (task: () => Promise<unknown>) => void;
};

/**
 * Starts a thread. `images` are the raw files the doctor attached; each one's
 * real type and size are checked from its bytes before anything is saved.
 */
export async function createThread(
  userId: string,
  input: unknown,
  images: Uint8Array[] = [],
  hooks: CreateThreadOptions = {},
): Promise<ThreadResult<{ id: number }>> {
  if (!(await canWrite(userId))) return { ok: false, error: "forbidden" };
  const parsed = newThread.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "invalid",
      fieldErrors: firstErrors(parsed.error),
    };
  if (images.length > threadImageUpload.maxCount) {
    return {
      ok: false,
      error: "invalid",
      fieldErrors: { images: copy.errors.imageCount },
    };
  }
  const files: { key: string; contentType: string; bytes: Uint8Array }[] = [];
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

  const category = await db.threadCategory.findFirst({
    where: { id: parsed.data.categoryId, active: true },
    select: { id: true },
  });
  if (!category) {
    return {
      ok: false,
      error: "invalid",
      fieldErrors: { categoryId: copy.errors.category },
    };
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
        authorId: userId,
        ...(options && {
          pollOptions: {
            create: options.map((label, position) => ({ label, position })),
          },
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
      select: { id: true },
    });
    // Followers hear about it in their notifications. Never throws.
    const tellFollowers = () => notifyFollowersOfThread(userId, row.id, thread.title);
    if (hooks.runAfter) hooks.runAfter(tellFollowers);
    else await tellFollowers();
    return { ok: true, id: row.id };
  } catch (error) {
    await deleteFilesQuietly(files.map((file) => file.key));
    throw error;
  }
}

/** A thread image for a signed-in member; null if the id is wrong or its thread is hidden. */
export async function findViewableThreadImage(
  id: number,
): Promise<{ key: string; contentType: string } | null> {
  const image = await db.threadImage.findFirst({
    where: { id, thread: { hidden: false } },
    select: { fileKey: true, contentType: true },
  });
  return image && { key: image.fileKey, contentType: image.contentType };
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
export async function addReply(
  userId: string,
  threadId: number,
  input: unknown,
): Promise<ThreadResult> {
  if (!(await canWrite(userId))) return { ok: false, error: "forbidden" };
  const parsed = newReply.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "invalid",
      fieldErrors: firstErrors(parsed.error),
    };
  const thread = await db.thread.findFirst({
    where: { id: threadId, hidden: false },
    select: { id: true },
  });
  if (!thread) return { ok: false, error: "notFound" };
  let parentId: number | null = null;
  /** Whose reply is being answered, to tell them. */
  let answeredAuthorId: string | null = null;
  if (parsed.data.parentId) {
    const parent = await db.threadReply.findFirst({
      where: { id: parsed.data.parentId, threadId, hidden: false },
      select: { id: true, parentId: true, authorId: true },
    });
    if (!parent) return { ok: false, error: "notFound" };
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
  await db.threadReply.create({
    data: { threadId, parentId, authorId: userId, body: parsed.data.body },
  });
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
    where: { id: threadId, hidden: false },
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
    where: { id: threadId, hidden: false },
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
    where: { id: optionId, threadId, thread: { hidden: false } },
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
    where: { id: threadId, hidden: false },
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
    where: { id: threadId, authorId: userId, hidden: false },
    select: { id: true, profilePinnedAt: true },
  });
  if (!thread) return { ok: false, error: "notFound" };
  if (pinned && !thread.profilePinnedAt) {
    const count = await db.thread.count({
      where: { authorId: userId, hidden: false, profilePinnedAt: { not: null } },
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
    select: { id: true, authorId: true, title: true, images: { select: { fileKey: true } } },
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
  await deleteFilesQuietly(thread.images.map((image) => image.fileKey));
  return { ok: true };
}

/** Hides a talk from the member's own feed. Others still see it. */
export async function hideThread(userId: string, threadId: number): Promise<ThreadResult> {
  const thread = await db.thread.findFirst({ where: { id: threadId, hidden: false }, select: { id: true } });
  if (!thread) return { ok: false, error: "notFound" };
  await db.threadHide.upsert({
    where: { threadId_userId: { threadId, userId } },
    create: { threadId, userId },
    update: {},
  });
  return { ok: true };
}

/**
 * Sends a talk to the moderators. One report per member per talk; reporting
 * again changes the reason. When enough different members have an open report
 * on it (`autoHideReportThreshold`), the talk is hidden until a moderator
 * has looked at it.
 */
export async function reportThread(
  userId: string,
  threadId: number,
  reason: string,
): Promise<ThreadResult<{ autoHidden: boolean }>> {
  const parsed = z.enum(reportReasons).safeParse(reason);
  if (!parsed.success) {
    return { ok: false, error: "invalid", fieldErrors: { reason: copy.errors.generic } };
  }
  const thread = await db.thread.findFirst({ where: { id: threadId, hidden: false }, select: { id: true } });
  if (!thread) return { ok: false, error: "notFound" };
  await db.threadReport.upsert({
    where: { threadId_reporterId: { threadId, reporterId: userId } },
    create: { threadId, reporterId: userId, reason: parsed.data },
    // A report a moderator had closed counts again when the member reports again.
    update: { reason: parsed.data, status: "open", resolvedAt: null, resolvedById: null },
  });
  return { ok: true, autoHidden: await autoHideIfReported("thread", threadId) };
}

/** Sends a reply to the moderators. Same rules as `reportThread`. */
export async function reportReply(
  userId: string,
  replyId: number,
  reason: string,
): Promise<ThreadResult<{ autoHidden: boolean }>> {
  const parsed = z.enum(reportReasons).safeParse(reason);
  if (!parsed.success) {
    return { ok: false, error: "invalid", fieldErrors: { reason: copy.errors.generic } };
  }
  const reply = await db.threadReply.findFirst({
    where: { id: replyId, hidden: false, thread: { hidden: false } },
    select: { id: true },
  });
  if (!reply) return { ok: false, error: "notFound" };
  await db.threadReplyReport.upsert({
    where: { replyId_reporterId: { replyId, reporterId: userId } },
    create: { replyId, reporterId: userId, reason: parsed.data },
    update: { reason: parsed.data, status: "open", resolvedAt: null, resolvedById: null },
  });
  return { ok: true, autoHidden: await autoHideIfReported("reply", replyId) };
}
