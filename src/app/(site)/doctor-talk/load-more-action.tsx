"use server";

import type { ReactNode } from "react";
import { z } from "zod";
import { LoadMoreThreads } from "@/components/site/doctor-talk/load-more";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { parseFeedState, talkFeedHref } from "@/lib/talk-feed";
import { adminAccess, getSession } from "@/server/auth/session";
import { readCollections } from "@/server/threads/collections";
import { listFeedPage } from "@/server/threads/feed";

const feedPageInput = z.object({
  /** The feed's own address (/doctor-talk?feed=saved&q=...): the state is read back from it. */
  href: z.string().max(700).startsWith("/doctor-talk"),
  cursor: z.string().max(40),
});

/**
 * The next page of the feed, as ready-made cards, for the "Load more" button.
 * Members only; the tab and filters are read from the feed's address and
 * checked again here.
 */
export async function loadMoreThreadsAction(input: unknown): Promise<ReactNode> {
  const session = await getSession();
  const parsed = feedPageInput.safeParse(input);
  if (!session || !parsed.success) return null;
  const query = new URL(parsed.data.href, "http://feed.local").searchParams;
  const state = parseFeedState(Object.fromEntries(query));
  const page = await listFeedPage(session.user.id, state, parsed.data.cursor);
  const collections = state.feed === "saved" ? (await readCollections(session.user.id)).collections : undefined;
  return (
    <>
      {page.threads.map((thread) => (
        <ThreadCard
          key={thread.id}
          thread={thread}
          canLike
          isAdmin={adminAccess(session, "content") === "ok"}
          viewerId={session.user.id}
          saved={state.feed === "saved"}
          collections={collections}
          savedBack={talkFeedHref(state)}
        />
      ))}
      {page.nextCursor && <LoadMoreThreads href={talkFeedHref(state)} cursor={page.nextCursor} />}
    </>
  );
}
