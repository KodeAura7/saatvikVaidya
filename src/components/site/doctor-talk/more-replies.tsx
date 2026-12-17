"use client";

import { useState } from "react";
import { threads as copy } from "@/content/threads";
import type { ReplyView } from "@/lib/threads";
import { ReplyList } from "./reply-list";

type Page = { replies: ReplyView[]; nextCursor: string | null };

/**
 * "Load more replies" under a thread's replies: fetches the next page of
 * top-level replies (with the replies to them) and lists them below.
 */
export function MoreReplies({
  threadId,
  cursor,
  writer,
  variant,
  onPosted,
}: {
  threadId: number;
  cursor: string;
  writer: boolean;
  variant: "cards" | "plain";
  onPosted?: () => void;
}) {
  const [page, setPage] = useState<Page | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  if (page) {
    return (
      <ReplyList
        replies={page.replies}
        writer={writer}
        threadId={threadId}
        onPosted={onPosted}
        variant={variant}
        nextCursor={page.nextCursor}
        quietWhenEmpty
      />
    );
  }
  const load = async () => {
    setState("loading");
    try {
      const response = await fetch(
        `/api/threads/${threadId}/replies?after=${encodeURIComponent(cursor)}`,
        { cache: "no-store" },
      );
      const result = (await response.json().catch(() => null)) as
        ({ ok?: boolean } & Partial<Page>) | null;
      if (!response.ok || !result?.ok || !result.replies) throw new Error("load failed");
      setPage({ replies: result.replies, nextCursor: result.nextCursor ?? null });
    } catch {
      setState("error");
    }
  };
  return (
    <div className="mt-3 grid justify-items-start gap-1">
      <button
        type="button"
        onClick={load}
        disabled={state === "loading"}
        className="min-h-11 cursor-pointer text-small font-bold text-brand hover:underline"
      >
        {state === "loading" ? copy.moreReplies.loading : copy.moreReplies.button}
      </button>
      {state === "error" && (
        <p role="alert" className="text-small text-danger">
          {copy.moreReplies.error}
        </p>
      )}
    </div>
  );
}
