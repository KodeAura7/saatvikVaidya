import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { courseForSale, courseHref, listedCourseWhere } from "@/lib/courses";
import { ebookCoverSrc, ebookHref } from "@/lib/ebooks";
import { isVerifiedDoctor, profilePath } from "@/lib/threads";
import { db } from "@/server/db";
import { memberThreadWhere, publicThreadWhere } from "@/server/threads/access";
import { feedPrivacyConditions } from "@/server/threads/blocks";
import { threadSearchConditions } from "@/server/threads/search";

// Site search by category (like a social app's "Posts / People / Pages"
// tabs): products come from the catalogue; this module finds influencers
// (verified users), courses, eBooks and Dr. Talk threads. Every word must match somewhere in the item, as in
// the catalogue's own search.

export const searchTypes = ["all", "influencers", "products", "courses", "ebooks", "threads"] as const;
export type SearchType = (typeof searchTypes)[number];

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** The tab in the URL (?type=); anything unknown is "all". */
export const searchTypeSchema = z
  .preprocess(first, z.enum(searchTypes))
  .catch("all");

/** Up to five words, as in the catalogue search. */
export const searchWords = (q: string | undefined): string[] =>
  (q ?? "").split(/\s+/).filter(Boolean).slice(0, 5);

/** Most results a non-product tab lists (no paging; refine the words instead). */
export const SEARCH_TAB_LIMIT = 30;

const everyWord = <T>(words: string[], any: (word: string) => T[]) =>
  words.map((word) => ({ OR: any(word) }));

export type CourseHit = {
  key: string;
  title: string;
  tag: string;
  body: string;
  instructor: string | null;
  pricePaise: number | null;
  /** The course page when it's sold online; otherwise the courses list. */
  href: string;
};

const courseWhere = (words: string[]): Prisma.CourseTeaserWhereInput => ({
  ...listedCourseWhere,
  AND: everyWord<Prisma.CourseTeaserWhereInput>(words, (word) => [
    { title: { contains: word } },
    { body: { contains: word } },
    { tag: { contains: word } },
    { instructor: { contains: word } },
  ]),
});

export async function searchCourses(
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<{ total: number; items: CourseHit[] }> {
  const words = searchWords(q);
  if (words.length === 0) return { total: 0, items: [] };
  const where = courseWhere(words);
  const [total, rows] = await Promise.all([
    db.courseTeaser.count({ where }),
    take <= 0 ? [] : db.courseTeaser.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      take,
      select: {
        key: true,
        title: true,
        tag: true,
        body: true,
        instructor: true,
        active: true,
        status: true,
        offerState: true,
        pricePaise: true,
      },
    }),
  ]);
  return {
    total,
    items: rows.map((row) => {
      const forSale = courseForSale(row);
      return {
        key: row.key,
        title: row.title,
        tag: row.tag,
        body: row.body,
        instructor: row.instructor,
        pricePaise: forSale ? row.pricePaise : null,
        href: forSale ? courseHref(row.key) : "/courses",
      };
    }),
  };
}

export type EbookHit = {
  id: number;
  title: string;
  author: string | null;
  description: string;
  isFree: boolean;
  pricePaise: number;
  cover: string | null;
  href: string;
};

const ebookWhere = (words: string[]): Prisma.EbookWhereInput => ({
  active: true,
  AND: everyWord<Prisma.EbookWhereInput>(words, (word) => [
    { title: { contains: word } },
    { author: { contains: word } },
    { description: { contains: word } },
  ]),
});

export async function searchEbooks(
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<{ total: number; items: EbookHit[] }> {
  const words = searchWords(q);
  if (words.length === 0) return { total: 0, items: [] };
  const where = ebookWhere(words);
  const [total, rows] = await Promise.all([
    db.ebook.count({ where }),
    take <= 0 ? [] : db.ebook.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }, { id: "asc" }],
      take,
      select: {
        id: true,
        slug: true,
        title: true,
        author: true,
        description: true,
        isFree: true,
        pricePaise: true,
        coverKey: true,
      },
    }),
  ]);
  return {
    total,
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      author: row.author,
      description: row.description,
      isFree: row.isFree,
      pricePaise: row.pricePaise,
      cover: row.coverKey ? ebookCoverSrc(row.id, row.coverKey) : null,
      href: ebookHref(row.slug),
    })),
  };
}

export type ThreadHit = {
  id: number;
  title: string;
  /** The start of the body, cut on the server. */
  snippet: string;
  authorName: string;
  categoryName: string | null;
  replyCount: number;
  createdAt: string;
};

const SNIPPET_CHARS = 160;

/** Where else a word may be found in a talk: the author's name and the topic's name. */
const threadWordExtras = (word: string): Prisma.ThreadWhereInput[] => [
  { author: { is: { name: { contains: word } } } },
  { category: { is: { active: true, name: { contains: word } } } },
];

/**
 * Dr. Talk threads for a signed-in member (the feed is for members only, so
 * the caller passes the session's user id; signed-out visitors get nothing).
 * Matches the title, text and tags (names and spellings, including Hindi,
 * Sanskrit and Hinglish through the alias tables); exact matches come first.
 * Only published, visible talks are considered, before the count and the
 * snippets are made, so nothing held for review can leak through either.
 */
export async function searchThreads(
  viewerId: string | null,
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<{ total: number; items: ThreadHit[] }> {
  const words = searchWords(q);
  if (!viewerId || words.length === 0) return { total: 0, items: [] };
  const conditions = await threadSearchConditions(words.join(" "), threadWordExtras);
  if (!conditions) return { total: 0, items: [] };
  // Held posts (under review, changes needed, not published, withdrawn) never show in search,
  // and restricted clinical cases only for members verified by our team (before the count and snippets).
  const where: Prisma.ThreadWhereInput = {
    AND: [await memberThreadWhere(viewerId), ...feedPrivacyConditions(viewerId, { profile: false }), conditions.where],
  };
  const select = {
    id: true,
    title: true,
    body: true,
    createdAt: true,
    author: { select: { name: true } },
    category: { select: { name: true, active: true } },
    _count: { select: { replies: { where: { hidden: false } } } },
  } as const;
  const newest = [{ createdAt: "desc" }, { id: "desc" }] as const;
  const total = await db.thread.count({ where });
  const exact = take <= 0 ? [] : await db.thread.findMany({ where: { AND: [where, conditions.exact] }, orderBy: [...newest], take, select });
  const rest =
    take - exact.length <= 0
      ? []
      : await db.thread.findMany({
          where: { AND: [where, { id: { notIn: exact.map((row) => row.id) } }] },
          orderBy: [...newest],
          take: take - exact.length,
          select,
        });
  return {
    total,
    items: [...exact, ...rest].map((row) => ({
      id: row.id,
      title: row.title,
      snippet:
        row.body.length > SNIPPET_CHARS
          ? `${row.body.slice(0, SNIPPET_CHARS).trimEnd()}…`
          : row.body,
      authorName: row.author.name,
      categoryName: row.category?.active ? row.category.name : null,
      replyCount: row._count.replies,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

export type InfluencerHit = {
  id: string;
  name: string;
  /** The account type's label, e.g. "Ayurveda Doctor". */
  typeLabel: string;
  followerCount: number;
  postCount: number;
  /** Their Dr. Talk profile; only verified doctors have one. */
  href: string | null;
};

const influencerWhere = (words: string[]): Prisma.UserWhereInput => ({
  role: "user",
  verificationStatus: "approved",
  AND: words.map((word) => ({ name: { contains: word } })),
});

/**
 * Influencers: verified users (documents approved by staff) whose name has
 * every word, most followed first. Only the name, account type and public
 * counts leave the server: never an email or phone number.
 */
export async function searchInfluencers(
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<{ total: number; items: InfluencerHit[] }> {
  const words = searchWords(q);
  if (words.length === 0) return { total: 0, items: [] };
  const where = influencerWhere(words);
  const [total, rows] = await Promise.all([
    db.user.count({ where }),
    take <= 0 ? [] : db.user.findMany({
      where,
      orderBy: [{ followers: { _count: "desc" } }, { name: "asc" }, { id: "asc" }],
      take,
      select: {
        id: true,
        name: true,
        verificationStatus: true,
        userType: { select: { key: true, label: true } },
        _count: {
          select: { followers: true, threads: { where: publicThreadWhere } },
        },
      },
    }),
  ]);
  return {
    total,
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      typeLabel: row.userType.label,
      followerCount: row._count.followers,
      postCount: row._count.threads,
      href: isVerifiedDoctor({
        userTypeKey: row.userType.key,
        verificationStatus: row.verificationStatus,
      })
        ? profilePath(row.id)
        : null,
    })),
  };
}
