import "server-only";
import { threads as copy } from "@/content/threads";
import { db } from "@/server/db";
import { filterRestrictedAuthorised } from "@/server/threads/access";
import { upsertUnreadNotification } from "@/server/notifications/notifications";

// Tells people about replies: the author of a talk when someone replies to it,
// and the author of a reply when someone answers that reply. Nobody is told
// about their own reply. Each person has one unread notification per talk;
// another reply updates it instead of stacking a second one.

/** Where a reply notification opens: the talk, at its replies. */
export const replyNoticeHref = (threadId: number) =>
  `/doctor-talk/${threadId}#replies-title`;

/** Notifies the talk's author and the answered reply's author. Never throws. */
export async function notifyReply(input: {
  threadId: number;
  replierId: string;
  /** Author of the reply that was answered; null for a reply to the talk itself. */
  answeredAuthorId: string | null;
  body: string;
}): Promise<void> {
  try {
    const [thread, replier] = await Promise.all([
      db.thread.findUnique({
        where: { id: input.threadId },
        select: { authorId: true, title: true, visibility: true },
      }),
      db.user.findUnique({ where: { id: input.replierId }, select: { name: true } }),
    ]);
    if (!thread || !replier) return;
    const body = `${thread.title}: ${input.body.replace(/\s+/g, " ").trim()}`;
    const href = replyNoticeHref(input.threadId);
    // Answering someone's reply is told as such, even if they wrote the talk.
    const recipients = new Map<string, "toThread" | "toReply">();
    if (thread.authorId !== input.replierId) recipients.set(thread.authorId, "toThread");
    if (input.answeredAuthorId && input.answeredAuthorId !== input.replierId) {
      recipients.set(input.answeredAuthorId, "toReply");
    }
    // A restricted clinical case is told only to people who may still open it.
    if (thread.visibility === "restricted") {
      const allowed = new Set(await filterRestrictedAuthorised([...recipients.keys()]));
      for (const userId of [...recipients.keys()]) if (!allowed.has(userId)) recipients.delete(userId);
    }
    for (const [userId, kind] of recipients) {
      await upsertUnreadNotification({
        userId,
        kind: "doctor_talk",
        title: copy.replyNotice[kind](replier.name),
        body,
        href,
      });
    }
  } catch (error) {
    console.error("notifyReply: not sent.", error);
  }
}
