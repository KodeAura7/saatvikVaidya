import "server-only";
import { threads as copy } from "@/content/threads";
import { logAdminAction, type AdminAction } from "@/server/admin/audit";
import { db } from "@/server/db";
import { moderationLimits, type ReviewDecision, type ThreadStatus } from "@/lib/threads";
import { sendTalkDecision } from "@/server/notify/talk";
import { createNotification } from "@/server/notifications/notifications";
import { deleteThread } from "@/server/threads/threads";

// Reports and review of Dr. Talk talks and replies. Members report (see
// reportThread and reportReply); a report only queues the content, and the
// number of reports never decides anything. A reviewer (an admin with the
// content permission) then records a decision on a talk (Published, Changes
// needed, Not published, or hold it Under review), each with the reviewer,
// reason and time logged and the author told; or hides, restores, deletes
// or dismisses. A report is open until a reviewer has dealt with it.

export type ReportTarget = "thread" | "reply";

export type ReportQueueStatus = "open" | "actioned";

export type ReportedItem = {
  target: ReportTarget;
  id: number;
  /** The talk the item belongs to (for a reply) or is. */
  threadId: number;
  threadTitle: string;
  authorName: string;
  /** The talk's details or the reply's text, cut for the list. */
  preview: string;
  hidden: boolean;
  /** Talks only: where the talk is in review. */
  status: ThreadStatus | null;
  statusReason: string | null;
  /** The author's appeal of a "Not published" decision, waiting for a reviewer. */
  appeal: { text: string; pending: boolean } | null;
  /** Talks only: the latest review decisions, newest first. */
  history: { decision: ThreadStatus; reason: string | null; reviewer: string | null; at: Date }[];
  reportCount: number;
  /** Reasons with how many members gave each, most given first. */
  reasons: { reason: string; count: number }[];
  reporters: string[];
  /** The optional notes reporters added. */
  contexts: string[];
  latestReportAt: Date;
};

const previewChars = 300;
const queueLimit = 200;

const clip = (text: string) =>
  text.length <= previewChars ? text : `${text.slice(0, previewChars - 1)}…`;

type ReportRow = {
  reason: string;
  context: string | null;
  createdAt: Date;
  reporter: { name: string };
};

function summarise(reports: ReportRow[], fallback: Date) {
  const counts = new Map<string, number>();
  for (const { reason } of reports) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return {
    reportCount: reports.length,
    reasons: [...counts]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count),
    // Only reviewers see who reported and what they added; never the author.
    reporters: reports.map((report) => report.reporter.name),
    contexts: reports.flatMap((report) => (report.context ? [report.context] : [])),
    latestReportAt: reports.length
      ? new Date(Math.max(...reports.map((report) => report.createdAt.getTime())))
      : fallback,
  };
}

/**
 * Talks and replies with reports in the given state: "open" (waiting for a
 * moderator) or "actioned" (hidden by a moderator and still hidden). Most
 * reported first, then newest.
 */
export async function listReportedItems(
  status: ReportQueueStatus = "open",
): Promise<ReportedItem[]> {
  const reportSelect = {
    where: { status },
    orderBy: { createdAt: "asc" },
    select: { reason: true, context: true, createdAt: true, reporter: { select: { name: true } } },
  } as const;
  const hiddenOnly = status === "actioned" ? { hidden: true } : {};
  const [threads, replies] = await Promise.all([
    db.thread.findMany({
      where: {
        // Waiting talks: reported, held for review, or with an appeal to decide.
        OR: [
          { reports: { some: { status } } },
          ...(status === "open" ? [{ status: "under_review" as const }, { appealStatus: "pending" as const }] : []),
        ],
        ...hiddenOnly,
      },
      take: queueLimit,
      select: {
        id: true,
        title: true,
        body: true,
        hidden: true,
        status: true,
        statusReason: true,
        appealText: true,
        appealStatus: true,
        updatedAt: true,
        author: { select: { name: true } },
        reports: reportSelect,
        reviews: {
          orderBy: { id: "desc" },
          take: 3,
          select: { decision: true, reason: true, createdAt: true, reviewer: { select: { name: true } } },
        },
      },
    }),
    db.threadReply.findMany({
      where: { reports: { some: { status } }, ...hiddenOnly },
      take: queueLimit,
      select: {
        id: true,
        body: true,
        hidden: true,
        createdAt: true,
        threadId: true,
        thread: { select: { title: true } },
        author: { select: { name: true } },
        reports: reportSelect,
      },
    }),
  ]);
  const items: ReportedItem[] = [
    ...threads.map((row) => ({
      target: "thread" as const,
      id: row.id,
      threadId: row.id,
      threadTitle: row.title,
      authorName: row.author.name,
      preview: clip(row.body),
      hidden: row.hidden,
      status: row.status,
      statusReason: row.statusReason,
      appeal: row.appealText ? { text: row.appealText, pending: row.appealStatus === "pending" } : null,
      history: row.reviews.map((review) => ({
        decision: review.decision,
        reason: review.reason,
        reviewer: review.reviewer?.name ?? null,
        at: review.createdAt,
      })),
      ...summarise(row.reports, row.updatedAt),
    })),
    ...replies.map((row) => ({
      target: "reply" as const,
      id: row.id,
      threadId: row.threadId,
      threadTitle: row.thread.title,
      authorName: row.author.name,
      preview: clip(row.body),
      hidden: row.hidden,
      status: null,
      statusReason: null,
      appeal: null,
      history: [],
      ...summarise(row.reports, row.createdAt),
    })),
  ];
  return items.sort(
    (a, b) =>
      b.reportCount - a.reportCount ||
      b.latestReportAt.getTime() - a.latestReportAt.getTime(),
  );
}

/** How many talks and replies wait in the open queue (for the admin nav, if wanted). */
export async function countOpenReportedItems(): Promise<number> {
  const [threads, replies] = await Promise.all([
    db.thread.count({
      where: {
        OR: [
          { reports: { some: { status: "open" } } },
          { status: "under_review" },
          { appealStatus: "pending" },
        ],
      },
    }),
    db.threadReply.count({ where: { reports: { some: { status: "open" } } } }),
  ]);
  return threads + replies;
}

export type ModerationAction = "hide" | "restore" | "delete" | "dismiss";

export type ModerationResult = { ok: true } | { ok: false; error: "notFound" };

export type ReviewResult =
  | { ok: true }
  | { ok: false; error: "notFound" | "invalid"; fieldErrors?: Record<string, string> };

/**
 * A reviewer's decision on a talk: "published" (shown to everyone; open
 * reports dismissed), "changes_needed" (the author edits and resubmits),
 * "not_published" (kept private; the author may appeal once), or
 * "under_review" (held while the reviewer checks). The reason is required for
 * every decision except "published". The decision, reviewer, reason and time
 * are logged (ThreadReview) and the author is told, without the reporters'
 * names or notes. Report volume plays no part. An appeal waiting on the talk
 * counts as answered.
 */
export async function reviewThread(
  reviewerId: string,
  threadId: number,
  decision: ReviewDecision,
  rawReason: string,
): Promise<ReviewResult> {
  const reason = rawReason.trim();
  if (decision !== "published" && reason.length < 3) {
    return { ok: false, error: "invalid", fieldErrors: { reason: copy.reports.errors.reason } };
  }
  if (reason.length > moderationLimits.reason) {
    return { ok: false, error: "invalid", fieldErrors: { reason: copy.reports.errors.reason } };
  }
  const now = new Date();
  const found = await db.$transaction(async (tx) => {
    const thread = await tx.thread.findUnique({
      where: { id: threadId },
      select: { id: true, title: true, authorId: true, status: true, appealStatus: true },
    });
    // The author's withdrawal is final: nothing to decide.
    if (!thread || thread.status === "withdrawn") return null;
    await tx.thread.update({
      where: { id: threadId },
      data: {
        status: decision,
        statusReason: decision === "published" ? null : reason,
        ...(thread.appealStatus === "pending" && { appealStatus: "decided" as const }),
      },
    });
    await tx.threadReview.create({
      data: { threadId, reviewerId, decision, reason: reason || null },
    });
    await tx.threadReport.updateMany({
      where: { threadId, status: "open" },
      data: {
        status: decision === "published" ? "dismissed" : "actioned",
        resolvedAt: now,
        resolvedById: reviewerId,
      },
    });
    await logAdminAction(tx, {
      actorId: reviewerId,
      action: "thread.review",
      resource: "Thread",
      resourceId: threadId,
      note: `${decision}${reason ? `: ${reason}` : ""}`,
    });
    return thread;
  });
  if (!found) return { ok: false, error: "notFound" };
  // Tell the author in the bell and by email. Neither ever throws.
  const href = `/doctor-talk/${threadId}`;
  const text = copy.held.notice[decision];
  await createNotification({
    userId: found.authorId,
    kind: "doctor_talk",
    title: text.title,
    body: reason ? `${found.title}: ${reason}` : found.title,
    href,
  });
  await sendTalkDecision(found.authorId, { id: threadId, title: found.title }, decision, reason || null);
  return { ok: true };
}

/**
 * A moderator's decision on a reported talk or reply, written to the admin log.
 *
 * - hide: hidden for good; its open reports count as actioned.
 * - restore: shown again; every report on it is dismissed, so it is not
 *   hidden again at once.
 * - dismiss: the reports were wrong; they are dismissed, and the content is
 *   shown if the reports had hidden it.
 * - delete: removed with everything under it.
 */
export async function moderateReported(
  adminId: string,
  target: ReportTarget,
  id: number,
  action: ModerationAction,
): Promise<ModerationResult> {
  if (target === "thread" && action === "delete") {
    return deleteThread(adminId, true, id).then((result) =>
      result.ok ? { ok: true } : { ok: false, error: "notFound" },
    );
  }
  const now = new Date();
  const resolution = { resolvedAt: now, resolvedById: adminId };
  return db.$transaction(async (tx): Promise<ModerationResult> => {
    const isThread = target === "thread";
    const row = isThread
      ? await tx.thread.findUnique({ where: { id }, select: { id: true, hidden: true } })
      : await tx.threadReply.findUnique({ where: { id }, select: { id: true, hidden: true } });
    if (!row) return { ok: false, error: "notFound" };

    const setHidden = (hidden: boolean) =>
      isThread
        ? tx.thread.update({ where: { id }, data: { hidden } })
        : tx.threadReply.update({ where: { id }, data: { hidden } });
    const resolveReports = (
      from: ("open" | "actioned")[],
      status: "actioned" | "dismissed",
    ) =>
      isThread
        ? tx.threadReport.updateMany({
            where: { threadId: id, status: { in: from } },
            data: { status, ...resolution },
          })
        : tx.threadReplyReport.updateMany({
            where: { replyId: id, status: { in: from } },
            data: { status, ...resolution },
          });

    let logged: "hide" | "restore" | "delete" | "report.dismiss";
    let count: number;
    if (action === "hide") {
      await setHidden(true);
      count = (await resolveReports(["open"], "actioned")).count;
      logged = "hide";
    } else if (action === "restore") {
      await setHidden(false);
      count = (await resolveReports(["open", "actioned"], "dismissed")).count;
      logged = "restore";
    } else if (action === "dismiss") {
      if (row.hidden) await setHidden(false);
      count = (await resolveReports(["open"], "dismissed")).count;
      logged = "report.dismiss";
    } else {
      // A reply goes with the replies under it.
      await tx.threadReply.deleteMany({ where: { parentId: id } });
      await tx.threadReply.delete({ where: { id } });
      count = 0;
      logged = "delete";
    }
    await logAdminAction(tx, {
      actorId: adminId,
      action: `${target}.${logged}` as AdminAction,
      resource: isThread ? "Thread" : "ThreadReply",
      resourceId: id,
      note: count > 0 ? `${count} report${count === 1 ? "" : "s"} resolved` : null,
    });
    return { ok: true };
  });
}
