import { ReadOnlyNotice } from "@/components/site/doctor-talk/read-only-notice";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AuthorLine,
  LinkedText,
  LikeButton,
  ThreadPoll,
} from "@/components/site/doctor-talk/thread-card";
import { LinkCard } from "@/components/site/doctor-talk/link-card";
import { ThreadImages } from "@/components/site/doctor-talk/image-viewer";
import { ReplyList } from "@/components/site/doctor-talk/reply-list";
import { ReplyForm } from "@/components/site/doctor-talk/thread-forms";
import {
  PortalShell,
  portalCardClasses,
} from "@/components/site/portal/page-hero";
import { Badge } from "@/components/ui/badge";
import { signInPath } from "@/lib/auth-routes";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import { ShareButton } from "@/components/share-button";
import { share as shareCopy } from "@/content/share";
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
      <PortalShell>
        <div className="mx-auto max-w-3xl">
          <Link
            href="/doctor-talk"
            className="mb-4 inline-flex min-h-11 items-center text-small font-bold text-brand"
          >
            ← {threads.back}
          </Link>
          <div className="dt-desk ds-desk dt-embed ds-feedlist">
            <ThreadCard thread={preview} canLike={false} />
            <SignInGate next={`/doctor-talk/${id}`} />
          </div>
        </div>
      </PortalShell>
    );
  }
  const found = await readThread(session.user.id, id);
  if (!found) notFound();
  const writer = await canWrite(session.user.id);
  const { thread, replies } = found;

  return (
    <PortalShell>
      <div className="mx-auto max-w-3xl">
        <Link
          href="/doctor-talk"
          className="mb-4 inline-flex min-h-11 items-center text-small font-bold text-brand"
        >
          ← {threads.back}
        </Link>
        <article className={`${portalCardClasses} p-6 max-sm:p-4`}>
          <div className="flex items-start justify-between gap-3">
            <AuthorLine author={thread.author} createdAt={thread.createdAt} />
            {thread.category && <Badge>{thread.category.name}</Badge>}
          </div>
          <h1 className="mt-4 text-h3 text-ink">{thread.title}</h1>
          <p className="mt-3 text-body-lg whitespace-pre-line text-ink">
            <LinkedText text={thread.body} />
          </p>
          {thread.link ? <LinkCard thread={thread} /> : <ThreadImages thread={thread} />}
          {thread.poll && (
            <ThreadPoll threadId={thread.id} poll={thread.poll} />
          )}
          <div className="mt-4 flex items-center gap-3 border-t border-line pt-2">
            <LikeButton thread={thread} canLike />
            <ShareButton
              path={`/doctor-talk/${thread.id}`}
              title={thread.title}
              text={shareCopy.talkText(thread.title)}
            />
          </div>
        </article>

        <section aria-labelledby="replies-title" className="mt-6">
          <h2 id="replies-title" className="mb-3 text-h3 text-ink">
            {threads.reply.listLabel} · {threads.reply.count(thread.replyCount)}
          </h2>
          <ReplyList replies={replies} writer={writer} threadId={thread.id} />
          <div className="mt-5">
            {writer ? (
              <ReplyForm threadId={thread.id} />
            ) : (
              <ReadOnlyNotice />
            )}
          </div>
        </section>
      </div>
    </PortalShell>
  );
}
