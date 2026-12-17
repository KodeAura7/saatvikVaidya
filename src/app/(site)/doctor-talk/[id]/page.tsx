import { ReadOnlyNotice } from "@/components/site/doctor-talk/read-only-notice";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReplyList } from "@/components/site/doctor-talk/reply-list";
import { ReplyForm } from "@/components/site/doctor-talk/thread-forms";
import { signInPath } from "@/lib/auth-routes";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { adminAccess, getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { canWrite, previewThread, readThread } from "@/server/threads/threads";

export const metadata: Metadata = { title: portalPages.doctorTalk.metaTitle };

export default async function ThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const session = await getSession();
  if (!session) {
    const preview = await previewThread(id);
    if (!preview) redirect(signInPath(`/doctor-talk/${id}`));
    return (
      <div className="dt-desk ds-desk dt-embed ds-thread-page">
        <Link href="/doctor-talk" className="ds-back">
          ← {threads.back}
        </Link>
        <div className="ds-feedlist">
          <ThreadCard thread={preview} canLike={false} detail />
          <SignInGate next={`/doctor-talk/${id}`} />
        </div>
      </div>
    );
  }
  const found = await readThread(session.user.id, id);
  if (!found) notFound();
  const writer = await canWrite(session.user.id);
  const { thread, replies, nextCursor } = found;

  return (
    <div className="dt-desk ds-desk dt-embed ds-thread-page">
      <Link href="/doctor-talk" className="ds-back">
        ← {threads.back}
      </Link>
      <div className="ds-feedlist">
        <ThreadCard
          thread={thread}
          canLike
          detail
          isAdmin={adminAccess(session, "content") === "ok"}
          viewerId={session.user.id}
        />
      </div>
      <section aria-labelledby="replies-title" className="ds-panel ds-replies">
        <h2 id="replies-title">
          {threads.reply.listLabel} · {threads.reply.count(thread.replyCount)}
        </h2>
        <ReplyList replies={replies} writer={writer} threadId={thread.id} nextCursor={nextCursor} />
        <div className="ds-reply-form">{writer ? <ReplyForm threadId={thread.id} /> : <ReadOnlyNotice />}</div>
      </section>
    </div>
  );
}
