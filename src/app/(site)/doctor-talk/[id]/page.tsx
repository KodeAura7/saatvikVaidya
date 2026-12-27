import { HeldNotice } from "@/components/site/doctor-talk/held-notice";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReplyList } from "@/components/site/doctor-talk/reply-list";
import { ReplyForm } from "@/components/site/doctor-talk/thread-forms";
import { ViewerProvider } from "@/components/site/doctor-talk/viewer-context";
import { portalPages } from "@/content/portal-pages";
import { share } from "@/content/share";
import { site } from "@/content/site";
import { threads } from "@/content/threads";
import { adminAccess, getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { getPostPreview } from "@/server/threads/preview";
import { getCapabilitiesFor, readThread, visitorThread } from "@/server/threads/threads";

/**
 * The link preview (C5): a public, published, unrestricted post shows its own
 * cleaned title and a short snippet; any other post, or none, gets the generic
 * card. The site's share image is always the picture. Crawlers get this from
 * the page itself, not from a redirect to sign in.
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id: rawId } = await params;
  const id = Number(rawId);
  const preview = await getPostPreview(id);
  const generic = preview.kind === "generic";
  const title = generic ? share.preview.genericTitle : share.preview.titleFor(preview.title);
  const description = generic
    ? share.preview.genericDescription
    : preview.description || share.preview.emptyDescription;
  const image = { url: site.share.image, width: 1200, height: 630, alt: site.share.imageAlt };
  return {
    title: generic ? portalPages.doctorTalk.metaTitle : preview.title,
    description,
    // Only a real public post is indexed; the generic card is not.
    robots: generic ? { index: false, follow: false } : undefined,
    alternates: generic ? undefined : { canonical: `/doctor-talk/${id}` },
    openGraph: {
      type: "article",
      siteName: site.name,
      url: generic ? "/doctor-talk" : `/doctor-talk/${id}`,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [site.share.image] },
  };
}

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
    // Restricted, held, hidden and missing posts all look the same here: a
    // generic page with sign-in, never a redirect (crawlers read the card) and
    // never a hint of which of them it is.
    if (!visit) {
      return (
        <div className="dt-desk ds-desk dt-embed ds-thread-page">
          <Link href="/doctor-talk" className="ds-back">
            ← {threads.back}
          </Link>
          <div className="ds-feedlist">
            <SignInGate next={`/doctor-talk/${id}`} />
          </div>
        </div>
      );
    }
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
