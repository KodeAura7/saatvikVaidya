"use server";

import type { ReactNode } from "react";
import { z } from "zod";
import { LoadMoreThreads } from "@/components/site/doctor-talk/load-more";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { threadFormats, threadSearchMax } from "@/lib/threads";
import { adminAccess, getSession } from "@/server/auth/session";
import { listThreadsPage } from "@/server/threads/threads";

const feedPageInput = z.object({
  feed: z.enum(["latest", "following", "saved"]),
  category: z.string().max(80).nullable(),
  format: z.enum(threadFormats).nullable(),
  search: z.string().trim().max(threadSearchMax).nullable(),
  tag: z.number().int().positive().nullable(),
  cursor: z.string().max(40),
});

/**
 * The next page of the feed, as ready-made cards, for the "Load more" button.
 * Members only; the filters are the feed's own, checked here again.
 */
export async function loadMoreThreadsAction(input: unknown): Promise<ReactNode> {
  const session = await getSession();
  const parsed = feedPageInput.safeParse(input);
  if (!session || !parsed.success) return null;
  const { feed, category, format, search, tag, cursor } = parsed.data;
  const page = await listThreadsPage(
    session.user.id,
    {
      categoryKey: category,
      following: feed === "following",
      saved: feed === "saved",
      format,
      search: search || null,
      tagId: tag,
    },
    cursor,
  );
  return (
    <>
      {page.threads.map((thread) => (
        <ThreadCard
          key={thread.id}
          thread={thread}
          canLike
          isAdmin={adminAccess(session, "content") === "ok"}
          viewerId={session.user.id}
        />
      ))}
      {page.nextCursor && (
        <LoadMoreThreads
          state={{ feed, category, format, search, tag }}
          cursor={page.nextCursor}
        />
      )}
    </>
  );
}
