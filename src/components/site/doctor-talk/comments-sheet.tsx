"use client";

import { useCallback, useState, type MouseEvent, type TouchEvent } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { MessageCircle, X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import type { ReplyView } from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { ui } from "@/content/ui";
import { DsComment } from "./ds-icons";
import { ReplyList } from "./reply-list";
import { ViewerProvider } from "./viewer-context";
import { ReplyForm } from "./thread-forms";

// The replies count under a thread in the feed. A tap slides a sheet up from
// the bottom, as in a social app, with the replies (and replies to them) and
// a reply box, so members don't leave the feed. Drag the sheet's top down,
// tap outside or press Esc to close it. Without JavaScript, or with a
// new-tab click, it is a plain link to the thread page.

type Loaded = {
  replyCount: number;
  replies: ReplyView[];
  canReply: boolean;
  /** The viewer's role has the media right (photos or a video on a reply). */
  canAttach: boolean;
  viewerId?: string;
  /** The author closed comments: replies stay readable, the box says so. */
  commentsClosed: boolean;
  nextCursor: string | null;
};

/** Drags shorter than this (in px) spring back instead of closing. */
const CLOSE_DRAG = 110;

export function CommentsButton({
  threadId,
  title,
  replyCount,
  ds = false,
}: {
  threadId: number;
  title: string;
  replyCount: number;
  /** Dr. Talk feed look (the client's v10 `.ds-tools` button). */
  ds?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"loading" | "error" | "ready">(
    "loading",
  );
  const [data, setData] = useState<Loaded | null>(null);
  const [touchY, setTouchY] = useState<number | null>(null);
  const [drag, setDrag] = useState(0);
  const href = `/doctor-talk/${threadId}`;

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/threads/${threadId}/replies`, {
        cache: "no-store",
      });
      const result = (await response.json().catch(() => null)) as
        ({ ok?: boolean } & Partial<Loaded>) | null;
      if (!response.ok || !result?.ok || !result.replies)
        throw new Error("load failed");
      setData({
        replyCount: result.replyCount ?? 0,
        replies: result.replies,
        canReply: Boolean(result.canReply),
        canAttach: Boolean(result.canAttach),
        viewerId: result.viewerId,
        commentsClosed: Boolean(result.commentsClosed),
        nextCursor: result.nextCursor ?? null,
      });
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [threadId]);

  const show = (event: MouseEvent) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    if (!data) setStatus("loading");
    setOpen(true);
    void load();
  };
  const retry = () => {
    setStatus("loading");
    void load();
  };

  const onTouchStart = (event: TouchEvent) =>
    setTouchY(event.touches[0]?.clientY ?? null);
  const onTouchMove = (event: TouchEvent) => {
    const y = event.touches[0]?.clientY;
    if (touchY !== null && y !== undefined) setDrag(Math.max(0, y - touchY));
  };
  const onTouchEnd = () => {
    if (drag > CLOSE_DRAG) setOpen(false);
    setTouchY(null);
    setDrag(0);
  };

  const count = copy.reply.count(data?.replyCount ?? replyCount);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <a
        href={href}
        onClick={show}
        aria-haspopup="dialog"
        aria-describedby={`thread-${threadId}`}
        data-ds={ds ? "comments" : undefined}
        className={
          ds
            ? "ds-tool-link"
            : "inline-flex min-h-11 items-center gap-1.5 text-small font-bold text-muted hover:text-brand"
        }
      >
        {ds ? <DsComment /> : <MessageCircle aria-hidden className="size-4" />}
        {ds ? <span>{copy.reply.count(replyCount)}</span> : copy.reply.count(replyCount)}
      </a>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-300 bg-backdrop data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-300 mx-auto h-[85dvh] w-full max-w-xl focus:outline-none data-[state=closed]:animate-sheet-down data-[state=open]:animate-sheet-up sm:h-[80dvh]"
        >
          {/* The drag moves this inner panel; the outer element runs the slide animation. */}
          <div
            className="flex h-full flex-col rounded-t-[24px] bg-surface shadow-modal"
            style={
              drag
                ? { transform: `translateY(${drag}px)` }
                : { transition: "transform 200ms ease" }
            }
          >
            <div
              className="relative shrink-0 touch-none border-b border-line px-14 pt-2.5 pb-3 text-center"
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
            >
              <span
                aria-hidden
                className="mx-auto block h-1 w-10 rounded-full bg-line-strong"
              />
              <Dialog.Title className="mt-2.5 truncate text-small font-extrabold text-ink">
                {copy.reply.listLabel} · {count}
              </Dialog.Title>
              <p className="truncate text-xs text-muted">{title}</p>
              <Dialog.Close asChild>
                <IconButton
                  label={ui.close}
                  variant="soft"
                  shape="round"
                  className="absolute top-3 right-3"
                >
                  <X aria-hidden />
                </IconButton>
              </Dialog.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
              {status === "loading" && (
                <p
                  role="status"
                  className="flex items-center justify-center gap-2 py-10 text-small text-muted"
                >
                  <Spinner className="size-5" />
                  {copy.sheet.loading}
                </p>
              )}
              {status === "error" && (
                <div className="grid justify-items-center gap-3 py-10 text-center">
                  <p role="alert" className="text-small text-muted">
                    {copy.sheet.failed}
                  </p>
                  <Button variant="secondary" size="sm" onClick={retry}>
                    {copy.sheet.retry}
                  </Button>
                </div>
              )}
              {status === "ready" && data && (
                <ViewerProvider viewerId={data.viewerId} canAttach={data.canAttach}>
                  <ReplyList
                    replies={data.replies}
                    writer={data.canReply}
                    threadId={threadId}
                    onPosted={load}
                    variant="plain"
                    nextCursor={data.nextCursor}
                  />
                  <Link
                    href={href}
                    className="mt-5 inline-flex min-h-11 items-center text-small font-bold text-brand hover:underline"
                  >
                    {copy.sheet.fullThread}
                  </Link>
                </ViewerProvider>
              )}
            </div>
            {status === "ready" && data && (
              <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
                {data.commentsClosed ? (
                  <p role="note" className="text-small font-bold text-muted">
                    {copy.comments.closed}
                  </p>
                ) : data.canReply ? (
                  <ViewerProvider viewerId={data.viewerId} canAttach={data.canAttach}>
                    <ReplyForm threadId={threadId} onPosted={load} compact />
                  </ViewerProvider>
                ) : null}
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
