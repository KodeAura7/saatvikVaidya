import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { courseForSale, courseHref, listedCourseWhere } from "@/lib/courses";
import { ebookCoverSrc, ebookHref } from "@/lib/ebooks";
import { learningTabHref } from "@/lib/learning";
import { safeSnippet } from "@/lib/post-preview";
import { QUIZ_QUESTION_COUNT } from "@/lib/quiz";
import { normaliseTerm, rankByTitle, titleRank } from "@/lib/search-text";
import { isVerifiedDoctor, profilePath } from "@/lib/threads";
import { threads as threadsCopy } from "@/content/threads";
import { brandProductWhere } from "@/server/brand/drafts";
import { listedSizeWhere } from "@/server/catalogue/sizes";
import type { CatalogueListing } from "@/server/catalogue/products";
import { db } from "@/server/db";
import { everyWordMatches, expandSearch, RANK_POOL, splitWords } from "@/server/search/expand";
import { memberThreadWhere, publicThreadWhere } from "@/server/threads/access";
import { feedPrivacyConditions } from "@/server/threads/blocks";
import { threadSearchConditions } from "@/server/threads/search";

// Universal search (C2): Dr. Talk posts, courses (with Saatvik Live and
// quizzes), products (Top Brands come from the catalogue; Build Your Brand
// is here), videos, books (eBooks and resources) and people. Every kind
// takes the typed words (each in its Hindi, English, Sanskrit and Hinglish
// spellings), counts all matches and lists the best ones: an exact title
// first, then a title that starts with the words, then one that contains
// them. Nothing a viewer may not see is read: access conditions are part of
// each query, so counts, titles, snippets and suggestions never carry it.

export const searchTypes = ["all", "posts", "courses", "products", "videos", "books", "people"] as const;
export type SearchType = (typeof searchTypes)[number];

/** Addresses from before the tabs were renamed keep working. */
const legacyTabs: Record<string, SearchType> = { threads: "posts", ebooks: "books", influencers: "people" };

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** The tab in the URL (?type=); anything unknown is "all". */
export const searchTypeSchema = z
  .preprocess((value) => {
    const one = first(value);
    return typeof one === "string" ? (legacyTabs[one] ?? one) : one;
  }, z.enum(searchTypes))
  .catch("all");

/** Up to five words, as in the catalogue search. */
export const searchWords = (q: string | undefined): string[] => splitWords(q);

/** Most results a non-product tab lists (no paging; refine the words instead). */
export const SEARCH_TAB_LIMIT = 30;

export type Found<T> = { total: number; items: T[] };
const none: Found<never> = { total: 0, items: [] };

// ─── Courses, Saatvik Live and quizzes ──────────────────────────────────────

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

const courseSelect = {
  key: true,
  title: true,
  tag: true,
  body: true,
  instructor: true,
  active: true,
  status: true,
  offerState: true,
  pricePaise: true,
} as const;

type CourseRow = Prisma.CourseTeaserGetPayload<{ select: typeof courseSelect }>;

function toCourseHit(row: CourseRow): CourseHit {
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
}

// Only the public card text is searched: never the joining details, the
// documents or the lessons, which belong to the people who enrolled.
const courseWhere = (words: string[][], extra: Prisma.CourseTeaserWhereInput = {}): Prisma.CourseTeaserWhereInput => ({
  ...listedCourseWhere,
  ...extra,
  AND: everyWordMatches<Prisma.CourseTeaserWhereInput>(words, (word) => [
    { title: { contains: word } },
    { body: { contains: word } },
    { tag: { contains: word } },
    { instructor: { contains: word } },
  ]),
});

export async function searchCourses(
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<Found<CourseHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const where = courseWhere(terms.words);
  const [total, rows] = await Promise.all([
    db.courseTeaser.count({ where }),
    take <= 0
      ? []
      : db.courseTeaser.findMany({
          where,
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          take: RANK_POOL,
          select: courseSelect,
        }),
  ]);
  return { total, items: rankByTitle(rows, (row) => row.title, terms.phrases, take).map(toCourseHit) };
}

export type LiveHit = { key: string; title: string; tag: string; body: string; when: string; href: string };

export async function searchLive(q: string | undefined, take = SEARCH_TAB_LIMIT): Promise<Found<LiveHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const where: Prisma.LiveSessionWhereInput = {
    active: true,
    AND: everyWordMatches<Prisma.LiveSessionWhereInput>(terms.words, (word) => [
      { title: { contains: word } },
      { body: { contains: word } },
      { tag: { contains: word } },
    ]),
  };
  const [total, rows] = await Promise.all([
    db.liveSession.count({ where }),
    take <= 0
      ? []
      : db.liveSession.findMany({
          where,
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          take: RANK_POOL,
          select: { key: true, title: true, tag: true, body: true, metaValue: true },
        }),
  ]);
  return {
    total,
    items: rankByTitle(rows, (row) => row.title, terms.phrases, take).map((row) => ({
      key: row.key,
      title: row.title,
      tag: row.tag,
      body: row.body,
      when: row.metaValue,
      href: learningTabHref("live"),
    })),
  };
}

export type QuizHit = { id: number; title: string; description: string | null; category: string | null; href: string };

/** Quizzes that are scheduled, started and complete (ten questions): what /quiz lists. */
export async function searchQuizzes(q: string | undefined, take = SEARCH_TAB_LIMIT): Promise<Found<QuizHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const where: Prisma.QuizWhereInput = {
    active: true,
    startsAt: { not: null, lte: new Date() },
    endsAt: { not: null },
    AND: everyWordMatches<Prisma.QuizWhereInput>(terms.words, (word) => [
      { title: { contains: word } },
      { description: { contains: word } },
      { category: { is: { name: { contains: word } } } },
    ]),
  };
  const rows = await db.quiz.findMany({
    where,
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    take: RANK_POOL,
    select: {
      id: true,
      title: true,
      description: true,
      category: { select: { name: true } },
      _count: { select: { questions: true } },
    },
  });
  const complete = rows.filter((row) => row._count.questions === QUIZ_QUESTION_COUNT);
  return {
    total: complete.length,
    items: take <= 0
      ? []
      : rankByTitle(complete, (row) => row.title, terms.phrases, take).map((row) => ({
          id: row.id,
          title: row.title,
          description: row.description,
          category: row.category?.name ?? null,
          href: `/quiz/${row.id}`,
        })),
  };
}

// ─── Books: eBooks and resources ────────────────────────────────────────────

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

const ebookWhere = (words: string[][]): Prisma.EbookWhereInput => ({
  active: true,
  AND: everyWordMatches<Prisma.EbookWhereInput>(words, (word) => [
    { title: { contains: word } },
    { author: { contains: word } },
    { description: { contains: word } },
  ]),
});

export async function searchEbooks(
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<Found<EbookHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const where = ebookWhere(terms.words);
  const [total, rows] = await Promise.all([
    db.ebook.count({ where }),
    take <= 0
      ? []
      : db.ebook.findMany({
          where,
          orderBy: [{ sortOrder: "asc" }, { title: "asc" }, { id: "asc" }],
          take: RANK_POOL,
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
    items: rankByTitle(rows, (row) => row.title, terms.phrases, take).map((row) => ({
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

export type ResourceHit = { key: string; title: string; description: string | null; topic: string; type: string; href: string };

const resourceWhere = (words: string[][], video: boolean): Prisma.LearningResourceWhereInput => ({
  active: true,
  resourceType: video ? "video" : { not: "video" },
  AND: everyWordMatches<Prisma.LearningResourceWhereInput>(words, (word) => [
    { title: { contains: word } },
    { description: { contains: word } },
    { topic: { contains: word } },
  ]),
});

const resourceSelect = { key: true, title: true, description: true, topic: true, resourceType: true } as const;

const toResourceHit = (row: { key: string; title: string; description: string | null; topic: string; resourceType: string }): ResourceHit => ({
  key: row.key,
  title: row.title,
  description: row.description,
  topic: row.topic,
  type: row.resourceType,
  // The resources tab opens the link itself; search never hands out the address.
  href: learningTabHref("resources", { q: row.title }),
});

/** Links on the courses page's "Ebooks & resources" tab that are not videos (those are under Videos). */
export async function searchResources(q: string | undefined, take = SEARCH_TAB_LIMIT): Promise<Found<ResourceHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const where = resourceWhere(terms.words, false);
  const [total, rows] = await Promise.all([
    db.learningResource.count({ where }),
    take <= 0
      ? []
      : db.learningResource.findMany({ where, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: RANK_POOL, select: resourceSelect }),
  ]);
  return { total, items: rankByTitle(rows, (row) => row.title, terms.phrases, take).map(toResourceHit) };
}

// ─── Build Your Brand products ──────────────────────────────────────────────

export type BrandProductHit = { id: number; name: string; brand: string | null; form: string; packSize: string; href: string };

/**
 * Products that can be ordered in the buyer's own packaging. Top Brands
 * products come from the catalogue search with the viewer's own price; the
 * launch price and every professional price stay out of search.
 */
export async function searchBuildYourBrand(q: string | undefined, take = SEARCH_TAB_LIMIT): Promise<Found<BrandProductHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const where: Prisma.ProductWhereInput = {
    ...brandProductWhere,
    ...listedSizeWhere(brandProductWhere),
    AND: everyWordMatches<Prisma.ProductWhereInput>(terms.words, (word) => [
      { name: { contains: word } },
      { brand: { is: { name: { contains: word } } } },
      { form: { is: { name: { contains: word } } } },
      { ingredients: { contains: word } },
    ]),
  };
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    take <= 0
      ? []
      : db.product.findMany({
          where,
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          take: RANK_POOL,
          select: { id: true, slug: true, name: true, packSize: true, brand: { select: { name: true } }, form: { select: { name: true } } },
        }),
  ]);
  return {
    total,
    items: rankByTitle(rows, (row) => row.name, terms.phrases, take).map((row) => ({
      id: row.id,
      name: row.name,
      brand: row.brand?.name ?? null,
      form: row.form.name,
      packSize: row.packSize,
      href: `/launch/${row.slug}`,
    })),
  };
}

// ─── Dr. Talk posts ─────────────────────────────────────────────────────────

export type ThreadHit = {
  id: number;
  title: string;
  /** The start of the text, cleaned of links, contacts, prices and patient names on the server. */
  snippet: string;
  authorName: string;
  categoryName: string | null;
  replyCount: number;
  createdAt: string;
};

/** Where else a word may be found in a talk: the author's name and the topic's name. */
const threadWordExtras = (word: string): Prisma.ThreadWhereInput[] => [
  { author: { is: { name: { contains: word } } } },
  { category: { is: { active: true, name: { contains: word } } } },
];

/** A talk with a video: an uploaded video or a shared link (the feed's "Video" format). */
const videoThreadWhere: Prisma.ThreadWhereInput = {
  OR: [{ linkUrl: { not: null } }, { images: { some: { contentType: { startsWith: "video/" } } } }],
};

const threadSelect = {
  id: true,
  title: true,
  body: true,
  visibility: true,
  createdAt: true,
  author: { select: { name: true } },
  category: { select: { name: true, active: true } },
  _count: { select: { replies: { where: { hidden: false } } } },
} as const;

async function findThreads(
  viewerId: string | null,
  q: string | undefined,
  take: number,
  only: Prisma.ThreadWhereInput[] = [],
): Promise<Found<ThreadHit>> {
  const words = splitWords(q);
  if (!viewerId || words.length === 0) return none;
  const conditions = await threadSearchConditions(words.join(" "), threadWordExtras);
  if (!conditions) return none;
  // Held posts (under review, changes needed, not published, withdrawn) and hidden ones never show;
  // restricted clinical cases show only to members verified by our team. All of this is in the
  // query, so the count, the titles and the snippets never see a post the viewer may not open.
  const where: Prisma.ThreadWhereInput = {
    AND: [await memberThreadWhere(viewerId), ...feedPrivacyConditions(viewerId, { profile: false }), conditions.where, ...only],
  };
  const total = await db.thread.count({ where });
  if (take <= 0 || total === 0) return { total, items: [] };
  const [rows, exactIds, terms] = await Promise.all([
    db.thread.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: RANK_POOL,
      select: threadSelect,
    }),
    db.thread.findMany({ where: { AND: [where, conditions.exact] }, select: { id: true }, take: RANK_POOL }),
    expandSearch(q),
  ]);
  const exact = new Set(exactIds.map((row) => row.id));
  // A tag that is exactly the search ranks with a title that contains it.
  const rank = (row: { id: number; title: string }) => {
    const byTitle = titleRank(row.title, terms.phrases);
    return exact.has(row.id) ? Math.min(byTitle, 2) : byTitle;
  };
  const best = rows
    .map((row, index) => ({ row, index, rank: rank(row) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, take)
    .map((entry) => entry.row);
  return {
    total,
    items: best.map((row) => ({
      id: row.id,
      title: row.title,
      snippet: safeSnippet(row.body),
      authorName: row.author.name,
      categoryName: row.category?.active ? row.category.name : null,
      replyCount: row._count.replies,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/**
 * Dr. Talk posts for a signed-in member (the feed is for members only, so
 * the caller passes the session's user id; signed-out visitors get nothing).
 * Matches the title, text and tags (names and spellings, including Hindi,
 * Sanskrit and Hinglish through the alias tables); exact titles come first.
 */
export async function searchThreads(
  viewerId: string | null,
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<Found<ThreadHit>> {
  const found = await findThreads(viewerId, q, take);
  return found;
}

// ─── Videos ─────────────────────────────────────────────────────────────────

export type VideoHit = {
  key: string;
  /** Where the video is: a Dr. Talk post, a course or the resources list. */
  kind: "post" | "course" | "resource";
  title: string;
  snippet: string;
  href: string;
};

/**
 * Videos: Dr. Talk posts with a video (same access as the Posts tab), courses
 * that have an overview video (the course page opens; the video's own address
 * is never handed out, nor are lessons) and video links in resources.
 */
export async function searchVideos(
  viewerId: string | null,
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<Found<VideoHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const courseVideos = courseWhere(terms.words, { videoUrl: { not: null } });
  const resourceVideos = resourceWhere(terms.words, true);
  const [posts, courseTotal, courseRows, resourceTotal, resourceRows] = await Promise.all([
    findThreads(viewerId, q, take, [videoThreadWhere]),
    db.courseTeaser.count({ where: courseVideos }),
    take <= 0
      ? []
      : db.courseTeaser.findMany({ where: courseVideos, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: RANK_POOL, select: courseSelect }),
    db.learningResource.count({ where: resourceVideos }),
    take <= 0
      ? []
      : db.learningResource.findMany({ where: resourceVideos, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: RANK_POOL, select: resourceSelect }),
  ]);
  const items: VideoHit[] = [
    ...posts.items.map((post) => ({
      key: `post-${post.id}`,
      kind: "post" as const,
      title: post.title,
      snippet: post.snippet,
      href: `/doctor-talk/${post.id}`,
    })),
    ...courseRows.map(toCourseHit).map((course) => ({
      key: `course-${course.key}`,
      kind: "course" as const,
      title: course.title,
      snippet: course.body,
      href: course.href,
    })),
    ...resourceRows.map(toResourceHit).map((resource) => ({
      key: `resource-${resource.key}`,
      kind: "resource" as const,
      title: resource.title,
      snippet: resource.description ?? "",
      href: resource.href,
    })),
  ];
  return {
    total: posts.total + courseTotal + resourceTotal,
    items: rankByTitle(items, (item) => item.title, terms.phrases, take),
  };
}

// ─── People ─────────────────────────────────────────────────────────────────

export type InfluencerHit = {
  id: string;
  name: string;
  /** The account type's label, e.g. "Ayurveda Doctor". */
  typeLabel: string;
  followerCount: number;
  postCount: number;
  /** Their Dr. Talk profile; only verified doctors have one. */
  href: string | null;
  /** The Saatvik Vaidya official account (it has no counts). */
  official?: boolean;
};

const influencerWhere = (words: string[][]): Prisma.UserWhereInput => ({
  role: "user",
  verificationStatus: "approved",
  AND: words.map((variants) => ({ OR: variants.map((variant) => ({ name: { contains: variant } })) })),
});

/**
 * Verified users (documents approved by staff, institutions included) whose
 * name has every word, most followed first. Only the name, account type and
 * public counts leave the server: never an email or phone number.
 */
export async function searchInfluencers(
  q: string | undefined,
  take = SEARCH_TAB_LIMIT,
): Promise<Found<InfluencerHit>> {
  const terms = await expandSearch(q);
  if (terms.words.length === 0) return none;
  const where = influencerWhere(terms.words);
  const [total, rows] = await Promise.all([
    db.user.count({ where }),
    take <= 0
      ? []
      : db.user.findMany({
          where,
          orderBy: [{ followers: { _count: "desc" } }, { name: "asc" }, { id: "asc" }],
          take: RANK_POOL,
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
  // The most followed come first among equal matches; an exact name beats a longer one.
  return {
    total,
    items: rankByTitle(rows, (row) => row.name, terms.phrases, take).map((row) => ({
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

/** The official account: found when every word is part of its name. No staff member's own name is searched. */
function officialHit(q: string | undefined): InfluencerHit | null {
  const words = splitWords(q).map(normaliseTerm);
  const name = normaliseTerm(`Saatvik Vaidya ${threadsCopy.identity.official}`);
  if (words.length === 0 || !words.every((word) => word.length >= 3 && name.includes(word))) return null;
  return {
    id: "official",
    name: threadsCopy.identity.official,
    typeLabel: threadsCopy.identity.officialBadge,
    followerCount: 0,
    postCount: 0,
    href: "/doctor-talk?by=official",
    official: true,
  };
}

/** People: verified professionals and institutions, and the official account. */
export async function searchPeople(q: string | undefined, take = SEARCH_TAB_LIMIT): Promise<Found<InfluencerHit>> {
  const [people, official] = [await searchInfluencers(q, take), officialHit(q)];
  if (!official) return people;
  return { total: people.total + 1, items: take <= 0 ? [] : [official, ...people.items].slice(0, take) };
}

/** Everything one search found, by kind (what the page passes to its tabs). */
export type SearchFound = {
  listing: CatalogueListing;
  brand: Found<BrandProductHit>;
  people: Found<InfluencerHit>;
  courses: Found<CourseHit>;
  live: Found<LiveHit>;
  quizzes: Found<QuizHit>;
  ebooks: Found<EbookHit>;
  resources: Found<ResourceHit>;
  threads: Found<ThreadHit>;
  videos: Found<VideoHit>;
};
