import { CompleteProfileLink } from "@/components/site/doctor-talk/complete-profile-link";
import type { Metadata } from "next";
import Link from "next/link";
import { DoctorTalkSidebar } from "@/components/site/doctor-talk/sidebar";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { LoadMoreThreads } from "@/components/site/doctor-talk/load-more";
import { ThreadComposer } from "@/components/site/doctor-talk/thread-composer";
import { SignedOutBars } from "@/components/site/doctor-talk/talk-bars";
import {
  ActiveFilters,
  clearAll,
  FeedFilters,
  FeedSearch,
  FeedTabs,
  FollowSuggestionsPanel,
  QuestionsBar,
  TopicFollowBar,
} from "@/components/site/doctor-talk/feed-controls";
import { FeedMemory } from "@/components/site/doctor-talk/feed-memory";
import { SavedCollectionsBar } from "@/components/site/doctor-talk/saved-collections";
import { ActiveRoleSwitcher } from "@/components/site/account/active-role-switcher";
import { roles as rolesCopy } from "@/content/roles";
import { readRoles } from "@/server/roles/roles";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { adminAccess, getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import { isNarrowed, parseFeedState, talkFeedHref, type TalkFeedState } from "@/lib/talk-feed";
import { canPublish } from "@/lib/threads";
import { resolveTag } from "@/server/threads/tags";
import { readCollections } from "@/server/threads/collections";
import { listFeedPage } from "@/server/threads/feed";
import { listFollowedTopicKeys, readFollowSuggestions } from "@/server/threads/topics";
import {
  getCapabilitiesFor,
  listMyHeldThreads,
  listThreadCategories,
  visitorFeed,
} from "@/server/threads/threads";

const copy = portalPages.doctorTalk;

export const metadata: Metadata = { title: copy.metaTitle };

/**
 * Dr. Talk: the Thread feed. Every signed-in member reads, likes and
 * comments; members with publishing rights also see the composer (only the
 * tools they may use); the others get a "Complete My Profile" link instead.
 * Signed-out visitors see three full posts, then blurred teasers.
 */
export default async function DoctorTalkPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const categories = session ? await listThreadCategories() : [];
  const parsed = parseFeedState(params);
  const state: TalkFeedState = {
    ...parsed,
    // An unknown or hidden topic falls back to all topics.
    category: categories.find((category) => category.key === parsed.category)?.key ?? null,
  };
  const isAdmin = adminAccess(session, "content") === "ok";
  const capabilities = session ? await getCapabilitiesFor(session.user.id) : null;
  const publisher = capabilities ? canPublish(capabilities) : false;
  // Members with more than one role act as one of them ("Active profile").
  const roleSet = session ? await readRoles(session.user.id) : null;
  const multiRole = roleSet !== null && roleSet.roles.length > 1;
  const held = session ? await listMyHeldThreads(session.user.id) : [];
  // ?after= is the "Load more" link for browsers without JavaScript.
  const after = typeof params.after === "string" ? params.after : null;
  const { threads: items, nextCursor } = session
    ? await listFeedPage(session.user.id, state, after)
    : { threads: [], nextCursor: null };
  const narrowed = isNarrowed(state);
  const activeTag = state.tag ? await resolveTag(state.tag) : null;
  const visitor = session ? null : await visitorFeed();
  const saved = state.feed === "saved";
  const collectionOverview = session && saved ? await readCollections(session.user.id) : null;
  const followedTopics = session ? await listFollowedTopicKeys(session.user.id) : [];
  const suggestions =
    session && state.feed === "following" && items.length === 0 && !narrowed
      ? await readFollowSuggestions(session.user.id)
      : null;
  const collectionError = typeof params.cerr === "string" ? params.cerr : null;
  const emptyKind = narrowed ? "narrowed" : state.feed;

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
          {session && roleSet && multiRole && (
            <section aria-label={rolesCopy.switcher.label} className="ds-panel mb-4 flex flex-col gap-3 p-4">
              <p className="text-small font-bold text-ink" data-testid="posting-as">
                {rolesCopy.switcher.postingAs(roleSet.active.label)}
              </p>
              {!publisher && roleSet.active.status !== "approved" && (
                <p className="text-small text-muted">{rolesCopy.switcher.pendingNote(roleSet.active.label)}</p>
              )}
              <ActiveRoleSwitcher
                roles={roleSet.roles.map((role) => ({ id: role.id, label: role.label, active: role.active }))}
              />
            </section>
          )}
          {session && capabilities && publisher && (
            <ThreadComposer
              categories={categories}
              authorName={session.user.name}
              capabilities={capabilities}
            />
          )}
          {session ? (
            <>
              {!publisher && <CompleteProfileLink className="mb-4" />}
              <FeedTabs state={state} />
              <FeedSearch state={state} />
              <FeedFilters state={state} categories={categories} tagName={activeTag?.name ?? null} />
              <ActiveFilters state={state} categories={categories} tagName={activeTag?.name ?? null} />
              <TopicFollowBar state={state} categories={categories} followedKeys={followedTopics} />
              {state.feed === "questions" && <QuestionsBar state={state} />}
              {collectionOverview && (
                <SavedCollectionsBar state={state} overview={collectionOverview} error={collectionError} />
              )}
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
              <FeedMemory />
              <div className="ds-feedlist">
                {items.length === 0 ? (
                  suggestions ? (
                    <FollowSuggestionsPanel suggestions={suggestions} />
                  ) : (
                    <section className="ds-empty ds-panel">
                      <h2>{emptyTitle(emptyKind, state)}</h2>
                      <p>{emptyText(emptyKind, state, publisher)}</p>
                      {narrowed && (
                        <Link href={talkFeedHref(clearAll(state))} className="tf-reset">
                          {threads.feed.clearFilters}
                        </Link>
                      )}
                    </section>
                  )
                ) : (
                  items.map((thread) => (
                    <ThreadCard
                      key={thread.id}
                      thread={thread}
                      canLike
                      isAdmin={isAdmin}
                      viewerId={session?.user.id}
                      saved={saved}
                      collections={collectionOverview?.collections}
                      savedBack={talkFeedHref(state)}
                    />
                  ))
                )}
                {nextCursor && <LoadMoreThreads href={talkFeedHref(state)} cursor={nextCursor} />}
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

type EmptyKind = "narrowed" | TalkFeedState["feed"];

function emptyTitle(kind: EmptyKind, state: TalkFeedState): string {
  if (kind === "narrowed") return state.unanswered ? threads.feed.emptyUnansweredTitle : threads.feed.noMatchTitle;
  switch (kind) {
    case "following":
      return threads.feed.followingEmptyTitle;
    case "saved":
      return threads.filters.savedEmptyTitle;
    case "questions":
      return threads.feed.emptyQuestionsTitle;
    default:
      return threads.emptyTitle;
  }
}

function emptyText(kind: EmptyKind, state: TalkFeedState, publisher: boolean): string {
  if (kind === "narrowed") return state.unanswered ? threads.feed.emptyUnansweredText : threads.feed.noMatchText;
  switch (kind) {
    case "following":
      return threads.feed.followingEmptyText;
    case "saved":
      return threads.filters.savedEmptyText;
    case "questions":
      return threads.feed.emptyQuestionsText;
    case "for_you":
      return threads.feed.emptyForYou;
    default:
      return publisher ? threads.emptyText : threads.emptyReadOnlyText;
  }
}
