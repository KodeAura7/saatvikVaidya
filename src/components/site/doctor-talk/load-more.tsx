"use client";

import { useState, useTransition, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { loadMoreThreadsAction } from "@/app/(site)/doctor-talk/load-more-action";
import { threads as copy } from "@/content/threads";
import { talkFeedHref, type TalkFeedState } from "@/lib/threads";

/**
 * "Load more talks" under the feed. With JavaScript the next page of cards
 * is fetched and shown in place of the button (which comes back if there is
 * still more). Without it, the button is a link to the same feed from that
 * place (`?after=`).
 */
export function LoadMoreThreads({
  state,
  cursor,
}: {
  state: TalkFeedState;
  cursor: string;
}) {
  const [loaded, setLoaded] = useState<ReactNode>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  if (loaded) return <>{loaded}</>;
  const base = talkFeedHref(state);
  const href = `${base}${base.includes("?") ? "&" : "?"}after=${encodeURIComponent(cursor)}`;
  const load = (event: MouseEvent) => {
    event.preventDefault();
    setFailed(false);
    start(async () => {
      try {
        setLoaded(await loadMoreThreadsAction({ ...state, cursor }));
      } catch {
        setFailed(true);
      }
    });
  };
  return (
    <div className="grid justify-items-center gap-2">
      <Link href={href} onClick={load} aria-busy={pending} className="ds-primary">
        {pending ? copy.loadMore.loading : copy.loadMore.button}
      </Link>
      {failed && (
        <p role="alert" className="text-small text-danger">
          {copy.loadMore.error}
        </p>
      )}
    </div>
  );
}
