import "server-only";
import { z } from "zod";
import { learning as copy } from "@/content/learning";
import { courseHref, listedCourseWhere } from "@/lib/courses";
import { ebookHref } from "@/lib/ebooks";
import {
  batchKey,
  batchLabel,
  feedbackLimits,
  isResourceUrl,
  learnerShortName,
  resourceLinkTypes,
  type ResourceItem,
} from "@/lib/learning";
import { logAdminAction } from "@/server/admin/audit";
import { fieldErrorsOf } from "@/server/admin/form";
import { db } from "@/server/db";
import { listEbooks, type EbookViewer } from "@/server/ebooks/ebooks";
import { enrolledCourseIds, listMyEnrolments, type MyCourse } from "./courses";

// Reads and writes behind the /courses tabs: My classroom, Ebooks &
// resources, and Past batches & feedback. Enrolment is a paid, uncancelled
// course order line (see courses.ts).

const paidLine = { kind: "course", order: { paidAt: { not: null }, status: { not: "cancelled" } } } as const;

// ─── My classroom ───────────────────────────────────────────────────────────

export type ClassroomCourse = MyCourse & {
  id: number;
  tag: string | null;
  duration: string | null;
  feedback: { rating: number; comment: string; hidden: boolean } | null;
};

/** The user's courses, newest enrolment first, with their own feedback. */
export async function listClassroom(userId: string): Promise<ClassroomCourse[]> {
  const mine = await listMyEnrolments(userId);
  if (mine.length === 0) return [];
  const rows = await db.courseTeaser.findMany({
    where: { key: { in: mine.map((c) => c.key) } },
    select: {
      id: true,
      key: true,
      tag: true,
      duration: true,
      feedback: { where: { userId }, select: { rating: true, comment: true, hidden: true } },
    },
  });
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return mine.flatMap((course) => {
    const row = byKey.get(course.key);
    if (!row) return [];
    return [
      {
        ...course,
        id: row.id,
        tag: row.tag,
        duration: row.duration,
        feedback: row.feedback[0] ?? null,
      },
    ];
  });
}

const feedbackInput = z.object({
  courseId: z.coerce.number({ error: copy.feedbackForm.errors.generic }).int().positive().max(2_147_483_647),
  rating: z.coerce
    .number({ error: copy.feedbackForm.errors.rating })
    .int(copy.feedbackForm.errors.rating)
    .min(feedbackLimits.ratingMin, copy.feedbackForm.errors.rating)
    .max(feedbackLimits.ratingMax, copy.feedbackForm.errors.rating),
  comment: z
    .string({ error: copy.feedbackForm.errors.comment })
    .trim()
    .min(feedbackLimits.commentMin, copy.feedbackForm.errors.comment)
    .max(feedbackLimits.commentMax, copy.feedbackForm.errors.comment),
});

export type FeedbackResult =
  | { ok: true }
  | { ok: false; fieldErrors: Record<string, string>; message?: string };

/**
 * Saves (or replaces) the learner's feedback on a course they're enrolled
 * in. Editing keeps a staff "hidden" flag as it was.
 */
export async function saveCourseFeedback(userId: string, raw: unknown): Promise<FeedbackResult> {
  const parsed = feedbackInput.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) };
  const { courseId, rating, comment } = parsed.data;
  const enrolled = await enrolledCourseIds(userId, [courseId]);
  if (!enrolled.has(courseId)) {
    return { ok: false, fieldErrors: {}, message: copy.feedbackForm.errors.notEnrolled };
  }
  await db.courseFeedback.upsert({
    where: { courseId_userId: { courseId, userId } },
    create: { courseId, userId, rating, comment },
    update: { rating, comment },
  });
  return { ok: true };
}

// ─── Ebooks & resources ─────────────────────────────────────────────────────

/** Active resource links and ebooks, in the admin's order (links first). */
export async function listLearningResources(viewer: EbookViewer): Promise<ResourceItem[]> {
  const [links, books] = await Promise.all([
    db.learningResource.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
    listEbooks(viewer),
  ]);
  const items: ResourceItem[] = [];
  for (const link of links) {
    // Rows are checked by the admin form; a bad one (edited in the database) is skipped.
    if (!isResourceUrl(link.url) || !(resourceLinkTypes as readonly string[]).includes(link.resourceType)) {
      console.error(`learning resources: skipped invalid row ${link.key}.`);
      continue;
    }
    items.push({
      key: `link-${link.key}`,
      title: link.title,
      description: link.description,
      type: link.resourceType as ResourceItem["type"],
      topic: link.topic,
      href: link.url,
      external: !link.url.startsWith("/"),
    });
  }
  for (const book of books) {
    items.push({
      key: `ebook-${book.slug}`,
      title: book.title,
      description: book.author ? copy.resources.byAuthor(book.author) : null,
      type: "ebook",
      topic: copy.resources.ebookTopic,
      href: ebookHref(book.slug),
      external: false,
    });
  }
  return items;
}

// ─── Past batches & feedback ────────────────────────────────────────────────

export type PastBatch = { key: string; label: string; learners: string[] };

export type CourseArchive = {
  key: string;
  title: string;
  href: string;
  /** Learners from before online enrolment (the admin's "enrolled before" figure). */
  earlierLearners: number;
  batches: PastBatch[];
};

/**
 * Listed courses that have learners, with their online enrolments grouped
 * into batches by India-time month (newest first). Learners are shown by
 * first name and last initial only.
 */
export async function listPastBatches(courseKey: string | null = null): Promise<CourseArchive[]> {
  const courses = await db.courseTeaser.findMany({
    where: { ...listedCourseWhere, ...(courseKey ? { key: courseKey } : {}) },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, key: true, title: true, enrolledBase: true },
  });
  if (courses.length === 0) return [];
  const lines = await db.orderItem.findMany({
    where: { ...paidLine, courseId: { in: courses.map((c) => c.id) } },
    orderBy: { order: { paidAt: "desc" } },
    select: { courseId: true, order: { select: { paidAt: true, userId: true, user: { select: { name: true } } } } },
  });

  const byCourse = new Map<number, Map<string, PastBatch & { seen: Set<string> }>>();
  for (const line of lines) {
    const { paidAt, userId, user } = line.order;
    if (line.courseId === null || !paidAt || !userId || !user) continue;
    const batches = byCourse.get(line.courseId) ?? new Map();
    byCourse.set(line.courseId, batches);
    const key = batchKey(paidAt);
    const batch = batches.get(key) ?? { key, label: batchLabel(paidAt), learners: [], seen: new Set<string>() };
    batches.set(key, batch);
    // One learner once per batch, even with two paid orders.
    if (batch.seen.has(userId)) continue;
    batch.seen.add(userId);
    batch.learners.push(learnerShortName(user.name));
  }

  return courses.flatMap((course) => {
    const batches = [...(byCourse.get(course.id)?.values() ?? [])]
      .sort((a, b) => b.key.localeCompare(a.key))
      .map(({ key, label, learners }) => ({ key, label, learners }));
    if (batches.length === 0 && course.enrolledBase <= 0) return [];
    return [
      {
        key: course.key,
        title: course.title,
        href: courseHref(course.key),
        earlierLearners: Math.max(0, course.enrolledBase),
        batches,
      },
    ];
  });
}

export type CourseFeedbackView = {
  id: number;
  courseKey: string;
  courseTitle: string;
  learner: string;
  rating: number;
  comment: string;
  createdAt: Date;
};

/** Shown feedback on listed courses, newest first (up to 100). */
export async function listCourseFeedback(courseKey: string | null = null): Promise<CourseFeedbackView[]> {
  const rows = await db.courseFeedback.findMany({
    where: { hidden: false, course: { ...listedCourseWhere, ...(courseKey ? { key: courseKey } : {}) } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      user: { select: { name: true } },
      course: { select: { key: true, title: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    courseKey: row.course.key,
    courseTitle: row.course.title,
    learner: learnerShortName(row.user.name),
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt,
  }));
}

/** Listed courses for the "Course" filter on the Past batches tab. */
export async function listListedCourseNames(): Promise<{ key: string; title: string }[]> {
  return db.courseTeaser.findMany({
    where: listedCourseWhere,
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { key: true, title: true },
  });
}

// ─── Staff ──────────────────────────────────────────────────────────────────

export type StaffFeedbackRow = CourseFeedbackView & { learnerName: string; hidden: boolean };

/** Every feedback row for Admin > Course feedback, newest first. */
export async function listFeedbackForStaff(): Promise<StaffFeedbackRow[]> {
  const rows = await db.courseFeedback.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 500,
    select: {
      id: true,
      rating: true,
      comment: true,
      hidden: true,
      createdAt: true,
      user: { select: { name: true } },
      course: { select: { key: true, title: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    courseKey: row.course.key,
    courseTitle: row.course.title,
    learner: learnerShortName(row.user.name),
    learnerName: row.user.name,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt,
    hidden: row.hidden,
  }));
}

/** Hides or shows one feedback row; false when it no longer exists. */
export async function setFeedbackHidden(actorId: string, id: number, hidden: boolean): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const row = await tx.courseFeedback.findUnique({ where: { id }, select: { hidden: true } });
    if (!row) return false;
    if (row.hidden === hidden) return true;
    await tx.courseFeedback.update({ where: { id }, data: { hidden } });
    await logAdminAction(tx, {
      actorId,
      action: "course.feedback",
      resource: "CourseFeedback",
      resourceId: id,
      changes: { hidden: { from: row.hidden, to: hidden } },
    });
    return true;
  });
}

/**
 * Whether /courses shows "Create a course": to visitors (it leads to sign-in),
 * doctors (the course area explains verification if still needed) and
 * admins; not to signed-in buyers, who can't teach.
 */
export async function showCreateCourse(user: { id: string; role?: string | null } | null): Promise<boolean> {
  if (!user) return true;
  if (user.role === "admin") return true;
  const row = await db.user.findUnique({ where: { id: user.id }, select: { userType: { select: { key: true } } } });
  return row?.userType.key === "doctor";
}
