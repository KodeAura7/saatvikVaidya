import { CompleteProfileLink } from "@/components/site/doctor-talk/complete-profile-link";
import type { Metadata } from "next";
import Link from "next/link";
import { DoctorTalkSidebar } from "@/components/site/doctor-talk/sidebar";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { LoadMoreThreads } from "@/components/site/doctor-talk/load-more";
import { ThreadComposer } from "@/components/site/doctor-talk/thread-composer";
import { SignedOutBars, TalkFilters } from "@/components/site/doctor-talk/talk-bars";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { adminAccess, getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import { z } from "zod";
import { canPublish, threadFormats, threadSearchMax, type TalkFeedState } from "@/lib/threads";
import { resolveTag } from "@/server/threads/tags";
import {
  getCapabilitiesFor,
  listMyHeldThreads,
  listThreadCategories,
  listThreadsPage,
  visitorFeed,
} from "@/server/threads/threads";

const copy = portalPages.doctorTalk;

export const metadata: Metadata = { title: copy.metaTitle };

// The feed's filters from the address. Anything unknown falls back to "all".
const feedSchema = z.enum(["following", "saved"]).optional().catch(undefined);
const formatSchema = z.enum(threadFormats).optional().catch(undefined);
const tagSchema = z.coerce.number().int().positive().optional().catch(undefined);
const searchSchema = z
  .string()
  .trim()
  .max(threadSearchMax)
  .optional()
  .catch(undefined);

/**
 * Dr. Talk: the Thread feed. Every signed-in member reads, likes and
 * comments; members with publishing rights also see the composer (only the
 * tools they may use); the others get a "Complete My Profile" link instead.
 * Signed-out visitors see three full posts, then blurred teasers.
 */
export default async function DoctorTalkPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    feed?: string;
    format?: string;
    q?: string;
    tag?: string;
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
    tag: tagSchema.parse(params.tag) ?? null,
  };
  const isAdmin = adminAccess(session, "content") === "ok";
  const capabilities = session ? await getCapabilitiesFor(session.user.id) : null;
  const publisher = capabilities ? canPublish(capabilities) : false;
  const held = session ? await listMyHeldThreads(session.user.id) : [];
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
          tagId: state.tag,
        },
        after,
      )
    : { threads: [], nextCursor: null };
  const narrowed = Boolean(state.category || state.format || state.search || state.tag);
  const activeTag = state.tag ? await resolveTag(state.tag) : null;
  const visitor = session ? null : await visitorFeed();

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
          {session && capabilities && publisher && (
            <ThreadComposer
              categories={categories}
              authorName={session.user.name}
              capabilities={capabilities}
            />
          )}
          {session ? (
            <>
              <TalkFilters categories={categories} state={state} tagName={activeTag?.name ?? null} />
              {!publisher && <CompleteProfileLink className="mb-4" />}
              {held.length > 0 && (
                <section aria-labelledby="held-posts" className="ds-panel mb-4 p-4 text-small">
                  <h2 id="held-posts" className="font-bold">
                    {threads.held.yourPosts}
                  </h2>
                  <ul className="mt-2 grid gap-1">
                    {held.map((post) => (
                      <li key={post.id}>
                        <Link href={`/doctor-talk/${post.id}`} className="font-bold text-brand underline">
                          {post.title}
                        </Link>{" "}
                        · {threads.held.status[post.status]}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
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
                            : publisher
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
                {visitor?.full.map((thread) => (
                  <ThreadCard key={thread.id} thread={thread} canLike={false} />
                ))}
                <SignInGate next="/doctor-talk" blurred={visitor?.blurred} />
              </div>
            </>
          )}
        </div>
        <DoctorTalkSidebar />
      </div>
    </div>
  );
}
