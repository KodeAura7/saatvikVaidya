import { ReadOnlyNotice } from "@/components/site/doctor-talk/read-only-notice";
import type { Metadata } from "next";
import Link from "next/link";
import { DoctorTalkSidebar } from "@/components/site/doctor-talk/sidebar";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { LoadMoreThreads } from "@/components/site/doctor-talk/load-more";
import { ThreadComposer } from "@/components/site/doctor-talk/thread-forms";
import { SignedOutBars, TalkFilters } from "@/components/site/doctor-talk/talk-bars";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { adminAccess, getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import { z } from "zod";
import { threadFormats, threadSearchMax, type TalkFeedState } from "@/lib/threads";
import {
  canWrite,
  listThreadCategories,
  listThreadsPage,
  previewThread,
} from "@/server/threads/threads";

const copy = portalPages.doctorTalk;

export const metadata: Metadata = { title: copy.metaTitle };

// The feed's filters from the address. Anything unknown falls back to "all".
const feedSchema = z.enum(["following", "saved"]).optional().catch(undefined);
const formatSchema = z.enum(threadFormats).optional().catch(undefined);
const searchSchema = z
  .string()
  .trim()
  .max(threadSearchMax)
  .optional()
  .catch(undefined);

/**
 * Dr. Talk: the Thread feed. Signed-in members read and like; verified
 * doctors start threads and reply.
 */
export default async function DoctorTalkPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    feed?: string;
    format?: string;
    q?: string;
    after?: string;
  }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const categories = session ? await listThreadCategories() : [];
  const feed = feedSchema.parse(params.feed);
  const state: TalkFeedState = {
    // "Following": talks by the doctors this member follows; "Saved": talks they saved.
    feed: feed ?? "latest",
    // An unknown or hidden category falls back to all topics.
    category:
      categories.find((category) => category.key === params.category)?.key ?? null,
    format: formatSchema.parse(params.format) ?? null,
    search: searchSchema.parse(params.q) || null,
  };
  const isAdmin = adminAccess(session, "content") === "ok";
  const writer = session ? await canWrite(session.user.id) : false;
  // ?after= is the "Load more" link for browsers without JavaScript.
  const after = typeof params.after === "string" ? params.after : null;
  const { threads: items, nextCursor } = session
    ? await listThreadsPage(
        session.user.id,
        {
          categoryKey: state.category,
          following: state.feed === "following",
          saved: state.feed === "saved",
          format: state.format,
          search: state.search,
        },
        after,
      )
    : { threads: [], nextCursor: null };
  const narrowed = Boolean(state.category || state.format || state.search);
  const preview = session ? null : await previewThread();

  return (
    <div className="dt-desk ds-desk">
      <header className="dt-hero ds-hero">
        <div>
          <span className="dt-kicker">{threads.v3.kicker}</span>
          <h1>{threads.v3.title}</h1>
          <p>{threads.v3.intro}</p>
          <Link className="ds-live" href={threads.v3.liveHref}>
            <i />
            {threads.v3.live}
          </Link>
        </div>
        <div className="dt-emblem" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M4 4h16v12H9l-5 4Z" />
          </svg>
        </div>
      </header>
      <div className="dt-layout">
        <div className="dt-feed">
          {session && writer && (
            <ThreadComposer categories={categories} authorName={session.user.name} />
          )}
          {session ? (
            <>
              <TalkFilters categories={categories} state={state} />
              {!writer && <ReadOnlyNotice className="mb-4" />}
              <div className="ds-feedlist">
                {items.length === 0 ? (
                  <section className="ds-empty ds-panel">
                    <h2>
                      {narrowed
                        ? threads.filters.noMatchTitle
                        : state.feed === "following"
                          ? threads.followingEmptyTitle
                          : state.feed === "saved"
                            ? threads.filters.savedEmptyTitle
                            : threads.emptyTitle}
                    </h2>
                    <p>
                      {narrowed
                        ? threads.filters.noMatchText
                        : state.feed === "following"
                          ? threads.followingEmptyText
                          : state.feed === "saved"
                            ? threads.filters.savedEmptyText
                            : writer
                              ? threads.emptyText
                              : threads.emptyReadOnlyText}
                    </p>
                  </section>
                ) : (
                  items.map((thread) => (
                    <ThreadCard
                      key={thread.id}
                      thread={thread}
                      canLike
                      isAdmin={isAdmin}
                      viewerId={session?.user.id}
                    />
                  ))
                )}
                {nextCursor && <LoadMoreThreads state={state} cursor={nextCursor} />}
              </div>
            </>
          ) : (
            <>
              <SignedOutBars />
              <div className="ds-feedlist">
                {preview && <ThreadCard thread={preview} canLike={false} />}
                <SignInGate next="/doctor-talk" />
              </div>
            </>
          )}
        </div>
        <DoctorTalkSidebar />
      </div>
    </div>
  );
}
