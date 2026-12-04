"use client";

import {
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ThreadView } from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { ui } from "@/content/ui";

// Thread images and the full-screen viewer they open, as in a social feed
// app: tap an image to see it large on a dark screen, swipe or use the
// arrows to move between a thread's images, and swipe down, press Esc or tap
// the cross to close. Each image is still a link to the file, so it opens
// without JavaScript (or in a new tab with Ctrl/Cmd-click).

const imageSrc = (id: number) => `/api/thread-images/${id}`;

/** A plain click: not a new-tab, new-window or download click. */
const plainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

/** Swipes shorter than this (in px) are treated as taps. */
const SWIPE = 50;

const viewerButton =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-surface/12 text-surface hover:bg-surface/24 focus-visible:outline-2 focus-visible:outline-surface";

function ImageViewer({
  images,
  author,
  index,
  onIndex,
  onClose,
}: {
  images: number[];
  author: string;
  /** The image shown, or null when the viewer is closed. */
  index: number | null;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const [touch, setTouch] = useState<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState(0);
  const total = images.length;
  const current = index ?? 0;
  const many = total > 1;
  const go = (step: number) => onIndex((current + step + total) % total);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!many) return;
    if (event.key === "ArrowLeft") go(-1);
    else if (event.key === "ArrowRight") go(1);
    else return;
    event.preventDefault();
  };
  const onTouchStart = (event: TouchEvent) => {
    const point = event.touches[0];
    if (point) setTouch({ x: point.clientX, y: point.clientY });
  };
  const onTouchMove = (event: TouchEvent) => {
    const point = event.touches[0];
    if (!touch || !point) return;
    setDrag(Math.max(0, point.clientY - touch.y));
  };
  const onTouchEnd = (event: TouchEvent) => {
    const point = event.changedTouches[0];
    const start = touch;
    setTouch(null);
    setDrag(0);
    if (!start || !point) return;
    const dx = point.clientX - start.x;
    const dy = point.clientY - start.y;
    if (dy > SWIPE * 2 && Math.abs(dy) > Math.abs(dx)) onClose();
    else if (many && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy))
      go(dx < 0 ? 1 : -1);
  };

  return (
    <Dialog.Root
      open={index !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-300 bg-ink data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          onKeyDown={onKeyDown}
          className="fixed inset-0 z-300 flex flex-col text-surface focus:outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <Dialog.Title className="sr-only">
            {copy.viewer.title(author)}
          </Dialog.Title>
          <div className="flex items-center justify-between gap-3 p-3 pt-[max(12px,env(safe-area-inset-top))]">
            <p aria-live="polite" className="pl-2 text-small font-bold">
              {many ? copy.viewer.counter(current + 1, total) : ""}
            </p>
            <Dialog.Close className={viewerButton} aria-label={ui.close}>
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <div
            className="relative flex min-h-0 flex-1 touch-pinch-zoom items-center justify-center px-2 select-none sm:px-16"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onClick={(event) =>
              event.target === event.currentTarget && onClose()
            }
          >
            {index !== null && (
              // Plain <img>: our own private route, which next/image can't fetch with the member's cookie.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={images[current]}
                src={imageSrc(images[current]!)}
                alt={copy.imageAlt(current + 1, total, author)}
                draggable={false}
                style={
                  drag
                    ? {
                        transform: `translateY(${drag}px)`,
                        opacity: Math.max(0.4, 1 - drag / 400),
                      }
                    : undefined
                }
                className="max-h-full max-w-full animate-fade-in object-contain"
              />
            )}
            {many && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={copy.viewer.previous}
                  className={cn(viewerButton, "absolute left-3 max-sm:hidden")}
                >
                  <ChevronLeft aria-hidden className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={copy.viewer.next}
                  className={cn(viewerButton, "absolute right-3 max-sm:hidden")}
                >
                  <ChevronRight aria-hidden className="size-6" />
                </button>
              </>
            )}
          </div>
          <div className="flex min-h-14 items-center justify-center gap-2 pb-[max(16px,env(safe-area-inset-bottom))]">
            {many &&
              images.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onIndex(i)}
                  aria-label={copy.viewer.open(i + 1, total)}
                  aria-current={i === current ? "true" : undefined}
                  className="grid size-6 cursor-pointer place-items-center"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "block size-2 rounded-full",
                      i === current ? "bg-surface" : "bg-surface/40",
                    )}
                  />
                </button>
              ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** An image link (named by its image) that opens the viewer at `index` on a plain click. */
function ImageLink({
  id,
  index,
  onOpen,
  className,
  children,
}: {
  id: number;
  index: number;
  onOpen: (index: number) => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={imageSrc(id)}
      target="_blank"
      rel="noopener"
      onClick={(event) => {
        if (!plainClick(event)) return;
        event.preventDefault();
        onOpen(index);
      }}
      className={cn("block cursor-zoom-in", className)}
    >
      {children}
    </a>
  );
}

/** A thread's images on its own page: large, each opening the viewer. */
export function ThreadImages({ thread }: { thread: ThreadView }) {
  const [open, setOpen] = useState<number | null>(null);
  const { images } = thread;
  if (images.length === 0) return null;
  const large = images.length === 1;
  return (
    <>
      <ul
        aria-label={copy.imagesLabel}
        className={cn(
          "mt-3.5 grid gap-2",
          large ? "grid-cols-1" : "grid-cols-2",
        )}
      >
        {images.map((id, index) => (
          <li key={id}>
            <ImageLink
              id={id}
              index={index}
              onOpen={setOpen}
              className="overflow-hidden rounded-md border border-line bg-surface-alt"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageSrc(id)}
                alt={copy.imageAlt(
                  index + 1,
                  images.length,
                  thread.author.name,
                )}
                loading="lazy"
                className={cn(
                  "w-full",
                  large
                    ? "max-h-96 object-contain"
                    : "aspect-square object-cover",
                )}
              />
            </ImageLink>
          </li>
        ))}
      </ul>
      <ImageViewer
        images={images}
        author={thread.author.name}
        index={open}
        onIndex={setOpen}
        onClose={() => setOpen(null)}
      />
    </>
  );
}

const FEED_MAX_IMAGES = 4;

/**
 * A thread's images in the feed, laid out like a social feed post: edge to
 * edge across the card, one image shown large, two side by side, three as
 * one wide image over two, four as a 2 x 2 grid. A tap opens the viewer,
 * which also shows any images beyond the fourth.
 */
export function FeedImages({ thread }: { thread: ThreadView }) {
  const [open, setOpen] = useState<number | null>(null);
  const { images } = thread;
  if (images.length === 0) return null;
  const shown = images.slice(0, FEED_MAX_IMAGES);
  const hidden = images.length - shown.length;
  const count = shown.length;
  return (
    <>
      <ul
        aria-label={copy.imagesLabel}
        className={cn(
          "-mx-5 mt-3.5 grid gap-0.5 overflow-hidden bg-line max-sm:-mx-4",
          count === 1 ? "grid-cols-1" : "grid-cols-2",
        )}
      >
        {shown.map((id, index) => {
          const wide = count === 3 && index === 0;
          const more = hidden > 0 && index === count - 1;
          return (
            <li key={id} className={cn("relative", wide && "col-span-2")}>
              <ImageLink
                id={id}
                index={index}
                onOpen={setOpen}
                className="bg-surface-alt"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageSrc(id)}
                  alt={copy.imageAlt(
                    index + 1,
                    images.length,
                    thread.author.name,
                  )}
                  loading="lazy"
                  className={cn(
                    "w-full object-cover",
                    count === 1
                      ? "max-h-[32rem] min-h-48"
                      : wide
                        ? "aspect-[2/1]"
                        : "aspect-square",
                  )}
                />
                {more && (
                  <span className="absolute inset-0 grid place-items-center bg-ink/55 text-h3 font-extrabold text-surface">
                    <span aria-hidden>+{hidden}</span>
                    <span className="sr-only">{copy.viewer.more(hidden)}</span>
                  </span>
                )}
              </ImageLink>
            </li>
          );
        })}
      </ul>
      <ImageViewer
        images={images}
        author={thread.author.name}
        index={open}
        onIndex={setOpen}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
