import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AuthorLine,
  LikeButton,
  LinkedText,
  ThreadImages,
  ThreadPoll,
} from "@/components/site/doctor-talk/thread-card";
import {
  ReplyForm,
  ReplyGroup,
  ReplyToButton,
} from "@/components/site/doctor-talk/thread-forms";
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
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { canWrite, previewThread, readThread } from "@/server/threads/threads";
import type { ReplyView } from "@/lib/threads";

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
          <ThreadCard thread={preview} canLike={false} />
          <SignInGate next={`/doctor-talk/${id}`} rows={2} />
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
          <ThreadImages thread={thread} />
          {thread.poll && (
            <ThreadPoll threadId={thread.id} poll={thread.poll} />
          )}
          <div className="mt-4 border-t border-line pt-2">
            <LikeButton thread={thread} canLike />
          </div>
        </article>

        <section aria-labelledby="replies-title" className="mt-6">
          <h2 id="replies-title" className="mb-3 text-h3 text-ink">
            {threads.reply.listLabel} · {threads.reply.count(thread.replyCount)}
          </h2>
          {replies.length === 0 ? (
            <p className="text-small text-muted">{threads.reply.none}</p>
          ) : (
            <ul className="grid gap-3">
              {replies.map((reply) => (
                <li key={reply.id} className={`${portalCardClasses} p-4`}>
                  <ReplyItem
                    reply={reply}
                    writer={writer}
                    threadId={thread.id}
                  />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5">
            {writer ? (
              <ReplyForm threadId={thread.id} />
            ) : (
              <p className="text-small text-muted">{threads.readOnlyNote}</p>
            )}
          </div>
        </section>
      </div>
    </PortalShell>
  );
}

/** One reply's author and text, with its "Reply" link for verified doctors. */
function ReplyBody({
  reply,
  writer,
  nested,
}: {
  reply: ReplyView;
  writer: boolean;
  nested?: boolean;
}) {
  return (
    <>
      <AuthorLine author={reply.author} createdAt={reply.createdAt} />
      <p className="mt-2.5 pl-10.5 text-small whitespace-pre-line text-ink max-sm:pl-0">
        <LinkedText text={reply.body} />
      </p>
      {writer && (
        <div className="-mb-2 pl-9.5 max-sm:-ml-1 max-sm:pl-0">
          <ReplyToButton authorName={reply.author.name} mention={nested} />
        </div>
      )}
    </>
  );
}

/** A top-level reply and the replies to it, indented underneath. */
function ReplyItem({
  reply,
  writer,
  threadId,
}: {
  reply: ReplyView;
  writer: boolean;
  threadId: number;
}) {
  const content = (
    <>
      <ReplyBody reply={reply} writer={writer} />
      {reply.replies.length > 0 && (
        <ul
          aria-label={threads.reply.nestedLabel(reply.author.name)}
          className="mt-3 ml-10.5 grid gap-3 border-l-2 border-line pl-4 max-sm:ml-1 max-sm:pl-3"
        >
          {reply.replies.map((child) => (
            <li key={child.id}>
              <ReplyBody reply={child} writer={writer} nested />
            </li>
          ))}
        </ul>
      )}
    </>
  );
  if (!writer) return content;
  return (
    <ReplyGroup
      threadId={threadId}
      parent={{ id: reply.id, authorName: reply.author.name }}
    >
      {content}
    </ReplyGroup>
  );
}
