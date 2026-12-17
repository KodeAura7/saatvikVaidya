import "server-only";
import { logAdminAction, type AdminAction } from "@/server/admin/audit";
import { db } from "@/server/db";
import type { ReportTarget } from "@/server/threads/auto-hide";
import { deleteThread } from "@/server/threads/threads";

// Reports of Dr. Talk talks and replies. Members report (see reportThread and
// reportReply); enough different members hide the content at once; a
// moderator then hides it for good, restores it, deletes it or dismisses the
// reports. A report is open until a moderator has dealt with it.

export type { ReportTarget };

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
  reportCount: number;
  /** Reasons with how many members gave each, most given first. */
  reasons: { reason: string; count: number }[];
  reporters: string[];
  latestReportAt: Date;
};

const previewChars = 300;
const queueLimit = 200;

const clip = (text: string) =>
  text.length <= previewChars ? text : `${text.slice(0, previewChars - 1)}…`;

type ReportRow = { reason: string; createdAt: Date; reporter: { name: string } };

function summarise(reports: ReportRow[]) {
  const counts = new Map<string, number>();
  for (const { reason } of reports) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return {
    reportCount: reports.length,
    reasons: [...counts]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count),
    reporters: reports.map((report) => report.reporter.name),
    latestReportAt: new Date(Math.max(...reports.map((report) => report.createdAt.getTime()))),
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
    select: { reason: true, createdAt: true, reporter: { select: { name: true } } },
  } as const;
  const hiddenOnly = status === "actioned" ? { hidden: true } : {};
  const [threads, replies] = await Promise.all([
    db.thread.findMany({
      where: { reports: { some: { status } }, ...hiddenOnly },
      take: queueLimit,
      select: {
        id: true,
        title: true,
        body: true,
        hidden: true,
        author: { select: { name: true } },
        reports: reportSelect,
      },
    }),
    db.threadReply.findMany({
      where: { reports: { some: { status } }, ...hiddenOnly },
      take: queueLimit,
      select: {
        id: true,
        body: true,
        hidden: true,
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
      ...summarise(row.reports),
    })),
    ...replies.map((row) => ({
      target: "reply" as const,
      id: row.id,
      threadId: row.threadId,
      threadTitle: row.thread.title,
      authorName: row.author.name,
      preview: clip(row.body),
      hidden: row.hidden,
      ...summarise(row.reports),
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
    db.thread.count({ where: { reports: { some: { status: "open" } } } }),
    db.threadReply.count({ where: { reports: { some: { status: "open" } } } }),
  ]);
  return threads + replies;
}

export type ModerationAction = "hide" | "restore" | "delete" | "dismiss";

export type ModerationResult = { ok: true } | { ok: false; error: "notFound" };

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
