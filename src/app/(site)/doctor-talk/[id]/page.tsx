import { HeldNotice } from "@/components/site/doctor-talk/held-notice";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReplyList } from "@/components/site/doctor-talk/reply-list";
import { ReplyForm } from "@/components/site/doctor-talk/thread-forms";
import { ViewerProvider } from "@/components/site/doctor-talk/viewer-context";
import { signInPath } from "@/lib/auth-routes";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { adminAccess, getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { getCapabilitiesFor, readThread, visitorThread } from "@/server/threads/threads";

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
    // Three full public posts; any later post is only a blurred teaser.
    const visit = await visitorThread(id);
    if (!visit) redirect(signInPath(`/doctor-talk/${id}`));
    return (
      <div className="dt-desk ds-desk dt-embed ds-thread-page">
        <Link href="/doctor-talk" className="ds-back">
          ← {threads.back}
        </Link>
        <div className="ds-feedlist">
          {visit.kind === "full" && <ThreadCard thread={visit.thread} canLike={false} detail />}
          <SignInGate
            next={`/doctor-talk/${id}`}
            blurred={visit.kind === "blurred" ? [visit.preview] : []}
          />
        </div>
      </div>
    );
  }
  const isReviewer = adminAccess(session, "content") === "ok";
  const found = await readThread(session.user.id, id, isReviewer);
  if (!found) notFound();
  const capabilities = await getCapabilitiesFor(session.user.id);
  const { thread, replies, nextCursor } = found;
  // Every signed-in member may reply, unless the author closed comments.
  const writer = capabilities.comment && !thread.commentsClosed && !thread.held;

  return (
    <div className="dt-desk ds-desk dt-embed ds-thread-page">
      <Link href="/doctor-talk" className="ds-back">
        ← {threads.back}
      </Link>
      {thread.held && (
        <HeldNotice
          threadId={thread.id}
          title={thread.title}
          body={thread.body}
          held={thread.held}
          isAuthor={thread.author.id === session.user.id}
        />
      )}
      <div className="ds-feedlist">
        <ThreadCard
          thread={thread}
          canLike={!thread.held}
          detail
          isAdmin={isReviewer}
          viewerId={session.user.id}
        />
      </div>
      <ViewerProvider viewerId={session.user.id} canAttach={capabilities.media && !thread.held}>
      <section aria-labelledby="replies-title" className="ds-panel ds-replies">
        <h2 id="replies-title">
          {threads.reply.listLabel} · {threads.reply.count(thread.replyCount)}
        </h2>
        <ReplyList replies={replies} writer={writer} threadId={thread.id} nextCursor={nextCursor} />
        <div className="ds-reply-form">
          {thread.commentsClosed ? (
            <p role="note" className="text-small font-bold text-muted">
              {threads.comments.closed}
            </p>
          ) : writer ? (
            <ReplyForm threadId={thread.id} />
          ) : null}
        </div>
      </section>
      </ViewerProvider>
    </div>
  );
}
