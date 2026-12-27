import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { logAdminAction } from "./audit";

// Backup and restore of categories, courses and Dr. Talk posts (with their
// replies, likes, saves, poll votes and so on) as one JSON file. Super admins
// only (the "database" area). Restoring never deletes: records with the same
// key (categories, courses) or id (posts, replies...) are updated and the
// rest are added. Rows that point at a user who doesn't exist here are
// skipped, because members are not part of the backup. Photos attached to
// posts are private files; the file lists them but doesn't carry the images.

import { backupSections } from "@/lib/backup-sections";

export { backupSections };
export type BackupSection = (typeof backupSections)[number];

export const BACKUP_APP = "saatvik-vaidya-backup";
export const BACKUP_VERSION = 1;
/** The largest backup file the import accepts. */
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

type Row = Record<string, unknown>;

export type BackupFile = {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  sections: {
    categories?: { productCategories: Row[]; talkCategories: Row[] };
    courses?: { courses: Row[]; feedback: Row[]; resources: Row[] };
    posts?: {
      threads: Row[];
      replies: Row[];
      likes: Row[];
      saves: Row[];
      hides: Row[];
      pollOptions: Row[];
      pollVotes: Row[];
      images: Row[];
      reports: Row[];
      replyReports: Row[];
      follows: Row[];
    };
  };
};

// ─── Export ─────────────────────────────────────────────────────────────────

/** A row without its database id: these records are matched by key on import. */
function withoutId<T extends { id: number }>(row: T): Omit<T, "id"> {
  const copy: Partial<T> = { ...row };
  delete copy.id;
  return copy as Omit<T, "id">;
}

export async function buildBackup(
  sections: readonly BackupSection[],
  actorId: string,
): Promise<{ json: string; fileName: string; counts: Record<string, number> }> {
  const want = new Set(sections);
  const counts: Record<string, number> = {};
  const file: BackupFile = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    sections: {},
  };

  // Read everything in one transaction so the pieces agree with each other.
  await db.$transaction(
    async (tx) => {
      if (want.has("categories")) {
        const productCategories = await tx.category.findMany({ orderBy: { id: "asc" } });
        const talkCategories = await tx.threadCategory.findMany({ orderBy: { id: "asc" } });
        file.sections.categories = {
          productCategories: productCategories.map(withoutId),
          talkCategories: talkCategories.map(withoutId),
        };
        counts.productCategories = productCategories.length;
        counts.talkCategories = talkCategories.length;
      }
      if (want.has("courses")) {
        const courses = await tx.courseTeaser.findMany({ orderBy: { id: "asc" } });
        const keyOf = new Map(courses.map((c) => [c.id, c.key]));
        const feedback = await tx.courseFeedback.findMany({ orderBy: { id: "asc" } });
        const resources = await tx.learningResource.findMany({ orderBy: { id: "asc" } });
        file.sections.courses = {
          courses: courses.map(withoutId),
          feedback: feedback.flatMap(({ courseId, ...withId }) => {
            const rest = withoutId(withId);
            const courseKey = keyOf.get(courseId);
            return courseKey ? [{ courseKey, ...rest }] : [];
          }),
          resources: resources.map(withoutId),
        };
        counts.courses = courses.length;
        counts.courseFeedback = feedback.length;
        counts.learningResources = resources.length;
      }
      if (want.has("posts")) {
        const talkCategories = await tx.threadCategory.findMany({ select: { id: true, key: true } });
        const catKey = new Map(talkCategories.map((c) => [c.id, c.key]));
        const threads = await tx.thread.findMany({ orderBy: { id: "asc" } });
        const posts: NonNullable<BackupFile["sections"]["posts"]> = {
          threads: threads.map(({ categoryId, ...rest }) => ({
            ...rest,
            categoryKey: categoryId === null ? null : (catKey.get(categoryId) ?? null),
          })),
          replies: await tx.threadReply.findMany({ orderBy: { id: "asc" } }),
          likes: await tx.threadLike.findMany({ orderBy: [{ threadId: "asc" }, { userId: "asc" }] }),
          saves: await tx.threadSave.findMany({ orderBy: [{ threadId: "asc" }, { userId: "asc" }] }),
          hides: await tx.threadHide.findMany({ orderBy: [{ threadId: "asc" }, { userId: "asc" }] }),
          pollOptions: await tx.threadPollOption.findMany({ orderBy: { id: "asc" } }),
          pollVotes: await tx.threadPollVote.findMany({ orderBy: [{ threadId: "asc" }, { userId: "asc" }] }),
          images: await tx.threadImage.findMany({ orderBy: { id: "asc" } }),
          reports: await tx.threadReport.findMany({ orderBy: { id: "asc" } }),
          replyReports: await tx.threadReplyReport.findMany({ orderBy: { id: "asc" } }),
          follows: await tx.userFollow.findMany({ orderBy: [{ followerId: "asc" }, { followingId: "asc" }] }),
        };
        file.sections.posts = posts;
        for (const [name, rows] of Object.entries(posts)) counts[`posts.${name}`] = rows.length;
      }
      await logAdminAction(tx, {
        actorId,
        action: "export.backup",
        resource: "Export",
        resourceId: [...want].sort().join("+"),
        changes: { sections: { from: null, to: [...want].sort().join(", ") } },
      });
    },
    { timeout: 120_000, maxWait: 10_000 },
  );

  const day = new Date().toISOString().slice(0, 10);
  return {
    json: JSON.stringify(file, null, 1),
    fileName: `saatvik-backup-${[...want].sort().join("-")}-${day}.json`,
    counts,
  };
}

// ─── Reading a file ─────────────────────────────────────────────────────────

const date = z.coerce.date();
const optDate = z.coerce.date().nullable().optional().transform((v) => v ?? null);
const text = (max: number) => z.string().max(max);
const optText = (max: number) => z.string().max(max).nullable().optional().transform((v) => v ?? null);
const userId = z.string().min(1).max(64);
const flag = z.boolean();
const int = z.number().int();

const productCategoryRow = z.object({
  key: text(64).min(1),
  kind: z.enum(["FORM", "PRACTICE_AREA"]),
  sortOrder: int,
  active: flag,
  name: text(80).min(1),
  glyph: optText(8),
  icon: z.string().nullable().optional(),
  showInTopBrands: flag,
  showInBuildBrand: flag,
  createdAt: date,
  updatedAt: date,
});

const talkCategoryRow = z.object({
  key: text(64).min(1),
  sortOrder: int,
  active: flag,
  name: text(80).min(1),
  createdAt: date,
  updatedAt: date,
});

const courseRow = z.object({
  key: text(64).min(1),
  sortOrder: int,
  active: flag,
  tag: text(60),
  title: text(160).min(1),
  body: text(300),
  metaLabel: text(40),
  metaValue: text(80),
  instructor: optText(80),
  duration: optText(40),
  videoUrl: optText(300),
  linkLabel: text(80),
  linkHref: optText(200),
  pricePaise: int.nullable().optional().transform((v) => v ?? null),
  gstRate: int,
  details: optText(65_000),
  category: optText(40),
  certification: optText(300),
  audience: optText(500),
  explore: optText(65_000),
  takeaway: optText(500),
  programmeStatus: optText(500),
  overviewNote: optText(300),
  documentsNote: optText(300),
  documentLabel: optText(60),
  documentUrl: optText(300),
  enrolledBase: int,
  accessDetails: optText(65_000),
  authorId: userId.nullable().optional().transform((v) => v ?? null),
  status: z.enum(["pending", "published", "rejected"]),
  reviewNote: optText(500),
  submittedAt: optDate,
  createdAt: date,
  updatedAt: date,
});

const feedbackRow = z.object({
  courseKey: text(64),
  userId,
  rating: int.min(1).max(5),
  comment: text(1000),
  hidden: flag,
  createdAt: date,
  updatedAt: date,
});

const resourceRow = z.object({
  key: text(64).min(1),
  sortOrder: int,
  active: flag,
  title: text(160).min(1),
  description: optText(400),
  url: text(500),
  resourceType: text(20),
  topic: text(60),
  createdAt: date,
  updatedAt: date,
});

const threadRow = z.object({
  id: int,
  authorId: userId,
  categoryKey: text(64).nullable().optional().transform((v) => v ?? null),
  title: text(160),
  body: text(65_000),
  hidden: flag,
  createdAt: date,
  updatedAt: date,
  linkUrl: optText(500),
  linkTitle: optText(200),
  pinnedAt: optDate,
  profilePinnedAt: optDate,
  // Review state: a held talk must stay held when a backup is restored.
  status: z.enum(["published", "under_review", "changes_needed", "not_published", "withdrawn"]).default("published"),
  statusReason: optText(500),
  commentsClosed: flag.default(false),
  appealText: optText(1000),
  appealStatus: z.enum(["pending", "decided"]).nullable().optional().transform((v) => v ?? null),
});
const replyRow = z.object({
  id: int,
  threadId: int,
  authorId: userId,
  body: text(2000),
  parentId: int.nullable().optional().transform((v) => v ?? null),
  hidden: flag,
  createdAt: date,
});
const threadUserRow = z.object({ threadId: int, userId, createdAt: date });
const pollOptionRow = z.object({ id: int, threadId: int, label: text(120), position: int });
const pollVoteRow = z.object({ threadId: int, userId, optionId: int, createdAt: date });
const imageRow = z.object({
  id: int,
  threadId: int,
  fileKey: text(191),
  contentType: text(32),
  position: int,
  createdAt: date,
});
const reportStatus = z.enum(["open", "actioned", "dismissed"]);
const reportBase = {
  id: int,
  reporterId: userId,
  reason: text(64),
  context: optText(500),
  status: reportStatus,
  createdAt: date,
  resolvedAt: optDate,
  resolvedById: userId.nullable().optional().transform((v) => v ?? null),
};
const threadReportRow = z.object({ ...reportBase, threadId: int });
const replyReportRow = z.object({ ...reportBase, replyId: int });
const followRow = z.object({ followerId: userId, followingId: userId, createdAt: date });

const list = <T extends z.ZodType>(row: T) => z.array(row).max(200_000).default([]);

const fileSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(BACKUP_VERSION),
  sections: z.object({
    categories: z
      .object({ productCategories: list(productCategoryRow), talkCategories: list(talkCategoryRow) })
      .optional(),
    courses: z
      .object({ courses: list(courseRow), feedback: list(feedbackRow), resources: list(resourceRow) })
      .optional(),
    posts: z
      .object({
        threads: list(threadRow),
        replies: list(replyRow),
        likes: list(threadUserRow),
        saves: list(threadUserRow),
        hides: list(threadUserRow),
        pollOptions: list(pollOptionRow),
        pollVotes: list(pollVoteRow),
        images: list(imageRow),
        reports: list(threadReportRow),
        replyReports: list(replyReportRow),
        follows: list(followRow),
      })
      .optional(),
  }),
});
export type ParsedBackup = z.infer<typeof fileSchema>;

export type ParseResult = { ok: true; backup: ParsedBackup } | { ok: false; message: string };

/** Checks a backup file's text. Reports the first wrong row in plain words. */
export function parseBackup(raw: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(raw.replace(/^﻿/, ""));
  } catch {
    return { ok: false, message: "notJson" };
  }
  if (!json || typeof json !== "object" || (json as Row).app !== BACKUP_APP) {
    return { ok: false, message: "notBackup" };
  }
  const parsed = fileSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: `bad:${issue?.path.join(".") ?? ""}` };
  }
  return { ok: true, backup: parsed.data };
}

/** Which sections a parsed file contains. */
export function sectionsIn(backup: ParsedBackup): BackupSection[] {
  return backupSections.filter((s) => backup.sections[s] !== undefined);
}

// ─── Import ─────────────────────────────────────────────────────────────────

export type TableResult = { created: number; updated: number; skipped: number };
export type ImportResult = Record<string, TableResult>;

const CHUNK = 500;

function chunks<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK));
  return out;
}

const unique = <T>(items: Iterable<T>) => [...new Set(items)];

export async function importBackup(
  backup: ParsedBackup,
  sections: readonly BackupSection[],
  actorId: string,
): Promise<ImportResult> {
  const want = new Set(sections.filter((s) => backup.sections[s] !== undefined));
  const result: ImportResult = {};
  const tally = (name: string): TableResult => (result[name] ??= { created: 0, updated: 0, skipped: 0 });

  await db.$transaction(
    async (tx) => {
      const existingUsers = async (ids: readonly string[]) => {
        const found = new Set<string>();
        for (const part of chunks(unique(ids))) {
          const rows = await tx.user.findMany({ where: { id: { in: part } }, select: { id: true } });
          for (const r of rows) found.add(r.id);
        }
        return found;
      };

      const cats = backup.sections.categories;
      if (want.has("categories") && cats) {
        const have = new Set(
          (await tx.category.findMany({ select: { key: true } })).map((c) => c.key),
        );
        const t = tally("productCategories");
        for (const row of cats.productCategories) {
          await tx.category.upsert({ where: { key: row.key }, create: row, update: row });
          if (have.has(row.key)) t.updated++;
          else t.created++;
        }
        const haveTalk = new Set(
          (await tx.threadCategory.findMany({ select: { key: true } })).map((c) => c.key),
        );
        const tt = tally("talkCategories");
        for (const row of cats.talkCategories) {
          await tx.threadCategory.upsert({ where: { key: row.key }, create: row, update: row });
          if (haveTalk.has(row.key)) tt.updated++;
          else tt.created++;
        }
      }

      const crs = backup.sections.courses;
      if (want.has("courses") && crs) {
        const users = await existingUsers(
          [...crs.courses.map((c) => c.authorId), ...crs.feedback.map((f) => f.userId)].filter(
            (v): v is string => !!v,
          ),
        );
        const have = new Set((await tx.courseTeaser.findMany({ select: { key: true } })).map((c) => c.key));
        const t = tally("courses");
        for (const row of crs.courses) {
          // A course whose author isn't here becomes a staff-made course.
          const data = { ...row, authorId: row.authorId && users.has(row.authorId) ? row.authorId : null };
          await tx.courseTeaser.upsert({ where: { key: row.key }, create: data, update: data });
          if (have.has(row.key)) t.updated++;
          else t.created++;
        }
        const idOf = new Map(
          (await tx.courseTeaser.findMany({ select: { id: true, key: true } })).map((c) => [c.key, c.id]),
        );
        const tf = tally("courseFeedback");
        for (const { courseKey, ...row } of crs.feedback) {
          const courseId = idOf.get(courseKey);
          if (!courseId || !users.has(row.userId)) {
            tf.skipped++;
            continue;
          }
          const key = { courseId_userId: { courseId, userId: row.userId } };
          const had = await tx.courseFeedback.findUnique({ where: key, select: { id: true } });
          await tx.courseFeedback.upsert({
            where: key,
            create: { ...row, courseId },
            update: row,
          });
          if (had) tf.updated++;
          else tf.created++;
        }
        const haveRes = new Set(
          (await tx.learningResource.findMany({ select: { key: true } })).map((c) => c.key),
        );
        const tr = tally("learningResources");
        for (const row of crs.resources) {
          await tx.learningResource.upsert({ where: { key: row.key }, create: row, update: row });
          if (haveRes.has(row.key)) tr.updated++;
          else tr.created++;
        }
      }

      const p = backup.sections.posts;
      if (want.has("posts") && p) {
        const users = await existingUsers([
          ...p.threads.map((r) => r.authorId),
          ...p.replies.map((r) => r.authorId),
          ...p.likes.map((r) => r.userId),
          ...p.saves.map((r) => r.userId),
          ...p.hides.map((r) => r.userId),
          ...p.pollVotes.map((r) => r.userId),
          ...p.reports.map((r) => r.reporterId),
          ...p.replyReports.map((r) => r.reporterId),
          ...p.follows.flatMap((r) => [r.followerId, r.followingId]),
        ]);
        const catId = new Map(
          (await tx.threadCategory.findMany({ select: { id: true, key: true } })).map((c) => [c.key, c.id]),
        );
        const haveThreads = new Set(
          (await tx.thread.findMany({ where: { id: { in: p.threads.map((r) => r.id) } }, select: { id: true } })).map((r) => r.id),
        );
        const tt = tally("threads");
        const threadIds = new Set<number>();
        for (const { categoryKey, ...row } of p.threads) {
          if (!users.has(row.authorId)) {
            tt.skipped++;
            continue;
          }
          const data = { ...row, categoryId: categoryKey ? (catId.get(categoryKey) ?? null) : null };
          await tx.thread.upsert({ where: { id: row.id }, create: data, update: data });
          threadIds.add(row.id);
          if (haveThreads.has(row.id)) tt.updated++;
          else tt.created++;
        }
        // Threads these rows may point at: the ones just restored, or already here.
        const allReferenced = unique([
          ...p.replies, ...p.likes, ...p.saves, ...p.hides, ...p.pollOptions,
          ...p.pollVotes, ...p.images, ...p.reports,
        ].map((r) => r.threadId));
        for (const part of chunks(allReferenced.filter((id) => !threadIds.has(id)))) {
          for (const r of await tx.thread.findMany({ where: { id: { in: part } }, select: { id: true } })) {
            threadIds.add(r.id);
          }
        }

        // Replies, in file order (a reply's parent is just a number).
        const haveReplies = new Set(
          (await tx.threadReply.findMany({ where: { id: { in: p.replies.map((r) => r.id) } }, select: { id: true } })).map((r) => r.id),
        );
        const tr = tally("replies");
        const replyIds = new Set<number>();
        for (const row of p.replies) {
          if (!threadIds.has(row.threadId) || !users.has(row.authorId)) {
            tr.skipped++;
            continue;
          }
          await tx.threadReply.upsert({ where: { id: row.id }, create: row, update: row });
          replyIds.add(row.id);
          if (haveReplies.has(row.id)) tr.updated++;
          else tr.created++;
        }

        // Rows made of two keys: add the missing ones, nothing to update.
        const addPairs = async (
          name: string,
          rows: readonly { threadId: number; userId: string; createdAt: Date }[],
          create: (data: { threadId: number; userId: string; createdAt: Date }[]) => Promise<{ count: number }>,
        ) => {
          const t = tally(name);
          const ok = rows.filter((r) => threadIds.has(r.threadId) && users.has(r.userId));
          t.skipped += rows.length - ok.length;
          for (const part of chunks(ok)) {
            const { count } = await create(part);
            t.created += count;
            t.updated += part.length - count; // already there
          }
        };
        await addPairs("likes", p.likes, (data) => tx.threadLike.createMany({ data, skipDuplicates: true }));
        await addPairs("saves", p.saves, (data) => tx.threadSave.createMany({ data, skipDuplicates: true }));
        await addPairs("hides", p.hides, (data) => tx.threadHide.createMany({ data, skipDuplicates: true }));

        const haveOptions = new Set(
          (await tx.threadPollOption.findMany({ where: { id: { in: p.pollOptions.map((r) => r.id) } }, select: { id: true } })).map((r) => r.id),
        );
        const to = tally("pollOptions");
        const optionIds = new Set<number>(haveOptions);
        for (const row of p.pollOptions) {
          if (!threadIds.has(row.threadId)) {
            to.skipped++;
            continue;
          }
          await tx.threadPollOption.upsert({ where: { id: row.id }, create: row, update: row });
          optionIds.add(row.id);
          if (haveOptions.has(row.id)) to.updated++;
          else to.created++;
        }
        const tv = tally("pollVotes");
        const votes = p.pollVotes.filter(
          (r) => threadIds.has(r.threadId) && users.has(r.userId) && optionIds.has(r.optionId),
        );
        tv.skipped += p.pollVotes.length - votes.length;
        for (const part of chunks(votes)) {
          const { count } = await tx.threadPollVote.createMany({ data: part, skipDuplicates: true });
          tv.created += count;
          tv.updated += part.length - count;
        }

        // Image rows only (the files stay where they are).
        const ti = tally("images");
        const images = p.images.filter((r) => threadIds.has(r.threadId));
        ti.skipped += p.images.length - images.length;
        for (const part of chunks(images)) {
          const { count } = await tx.threadImage.createMany({ data: part, skipDuplicates: true });
          ti.created += count;
          ti.updated += part.length - count;
        }

        const tp = tally("reports");
        const reports = p.reports.filter((r) => threadIds.has(r.threadId) && users.has(r.reporterId));
        tp.skipped += p.reports.length - reports.length;
        for (const part of chunks(reports)) {
          const { count } = await tx.threadReport.createMany({
            data: part.map((r) => ({ ...r, resolvedById: r.resolvedById && users.has(r.resolvedById) ? r.resolvedById : null })),
            skipDuplicates: true,
          });
          tp.created += count;
          tp.updated += part.length - count;
        }
        const trr = tally("replyReports");
        const replyReports = p.replyReports.filter(
          (r) => (replyIds.has(r.replyId)) && users.has(r.reporterId),
        );
        trr.skipped += p.replyReports.length - replyReports.length;
        for (const part of chunks(replyReports)) {
          const { count } = await tx.threadReplyReport.createMany({
            data: part.map((r) => ({ ...r, resolvedById: r.resolvedById && users.has(r.resolvedById) ? r.resolvedById : null })),
            skipDuplicates: true,
          });
          trr.created += count;
          trr.updated += part.length - count;
        }

        const tfo = tally("follows");
        const follows = p.follows.filter((r) => users.has(r.followerId) && users.has(r.followingId));
        tfo.skipped += p.follows.length - follows.length;
        for (const part of chunks(follows)) {
          const { count } = await tx.userFollow.createMany({ data: part, skipDuplicates: true });
          tfo.created += count;
          tfo.updated += part.length - count;
        }
      }

      await logAdminAction(tx, {
        actorId,
        action: "import.backup",
        resource: "Export",
        resourceId: [...want].sort().join("+"),
        changes: { sections: { from: null, to: [...want].sort().join(", ") } },
        note: Object.entries(result)
          .map(([name, r]) => `${name}: +${r.created} ~${r.updated} -${r.skipped}`)
          .join("; "),
      });
    },
    { timeout: 300_000, maxWait: 10_000 },
  );

  return result;
}
