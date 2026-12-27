import "server-only";
import { threads as copy } from "@/content/threads";
import type { ReviewDecision } from "@/lib/threads";
import { isPlaceholderEmail } from "@/server/auth/placeholder-email";
import { db } from "@/server/db";
import { sendEmail, siteLink } from "./compose";

// The email an author gets when a reviewer decides on their Dr. Talk post
// (the bell notification is saved by src/server/threads/moderation.ts). It
// carries the decision and the reviewer's reason only: never who reported
// the post or what they wrote. Text lives in src/content/threads.ts. A mail
// problem is logged and never undoes the decision.

export async function sendTalkDecision(
  authorId: string,
  talk: { id: number; title: string },
  decision: ReviewDecision,
  reason: string | null,
): Promise<void> {
  try {
    const author = await db.user.findUnique({
      where: { id: authorId },
      select: { name: true, email: true },
    });
    if (!author || isPlaceholderEmail(author.email)) return;
    const text = copy.held.notice[decision];
    await sendEmail(author.email, {
      subject: text.subject(talk.title),
      greetName: author.name,
      heading: text.title,
      footer: "account",
      blocks: [
        { kind: "text", text: text.line(talk.title) },
        ...(reason
          ? [{ kind: "note" as const, title: copy.held.reasonLabel, text: reason, tone: "warning" as const }]
          : []),
        { kind: "text", text: text.next },
        { kind: "button", label: copy.held.openPost, href: siteLink(`/doctor-talk/${talk.id}`) },
      ],
    });
  } catch (error) {
    console.error("sendTalkDecision: not sent.", error);
  }
}
