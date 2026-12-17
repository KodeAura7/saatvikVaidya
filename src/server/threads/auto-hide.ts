import "server-only";
import { autoHideReportThreshold } from "@/lib/threads";
import { db } from "@/server/db";

export type ReportTarget = "thread" | "reply";

/**
 * Hides the talk or reply if `autoHideReportThreshold` different members have
 * an open report on it. Safe to call again: it only ever hides, and does
 * nothing for content that is already hidden. True if it is hidden now.
 */
export async function autoHideIfReported(
  target: ReportTarget,
  id: number,
): Promise<boolean> {
  // One report per member per target (unique), so the count is of different members.
  if (target === "thread") {
    const open = await db.threadReport.count({ where: { threadId: id, status: "open" } });
    if (open < autoHideReportThreshold) return false;
    await db.thread.updateMany({ where: { id, hidden: false }, data: { hidden: true } });
    return true;
  }
  const open = await db.threadReplyReport.count({ where: { replyId: id, status: "open" } });
  if (open < autoHideReportThreshold) return false;
  await db.threadReply.updateMany({ where: { id, hidden: false }, data: { hidden: true } });
  return true;
}
