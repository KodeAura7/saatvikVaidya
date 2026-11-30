import { Fragment } from "react";
import Link from "next/link";
import { BadgeCheck, Check, Heart, MessageCircle } from "lucide-react";
import { likeAction, voteAction } from "@/app/(site)/doctor-talk/actions";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { pollPercent, profilePath, splitLinks, type PollView, type ThreadAuthor, type ThreadView } from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { portalCardClasses } from "../portal/page-hero";

/**
 * The author's avatar, name and time. A verified doctor's avatar and name
 * open their profile (where members follow them).
 */
export function AuthorLine({ author, createdAt }: { author: ThreadAuthor; createdAt: string }) {
  const href = author.isDoctor ? profilePath(author.id) : null;
  return (
    <div className="flex items-center gap-2.5">
      {href ? (
        <Link href={href} tabIndex={-1} aria-hidden className="shrink-0 rounded-[9px]">
          <Avatar name={author.name} size="sm" decorative />
        </Link>
      ) : (
        <Avatar name={author.name} size="sm" decorative />
      )}
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-small font-extrabold text-ink">
          {href ? (
            <Link
              href={href}
              title={copy.people.viewProfile(author.name)}
              className="block truncate hover:text-brand hover:underline"
            >
              {author.name}
            </Link>
          ) : (
            <span className="truncate">{author.name}</span>
          )}
          {author.isDoctor && (
            <BadgeCheck aria-label={copy.doctorBadge} role="img" className="size-4 shrink-0 fill-orange-strong text-orange-strong [&_path:last-child]:stroke-surface" />
          )}
        </p>
        <p className="text-xs text-muted">
          <time dateTime={createdAt}>{formatDateTime(new Date(createdAt))}</time>
        </p>
      </div>
    </div>
  );
}

/**
 * Plain text with pasted web links shown as links (opening in a new tab).
 * Links come from members, so search engines are told not to follow them,
 * and the new tab gets no access to this page.
 */
export function LinkedText({ text }: { text: string }) {
  return splitLinks(text).map((part, index) =>
    part.type === "text" ? (
      <Fragment key={index}>{part.value}</Fragment>
    ) : (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className="font-bold break-all text-brand underline underline-offset-2 hover:text-brand-mid"
      >
        {part.value}
        <span className="sr-only"> {copy.newTab}</span>
      </a>
    ),
  );
}

const imageSrc = (id: number) => `/api/thread-images/${id}`;

/**
 * A thread's images on its own page: large, each opening full size in a new
 * tab.
 */
export function ThreadImages({ thread }: { thread: ThreadView }) {
  const { images } = thread;
  if (images.length === 0) return null;
  const large = images.length === 1;
  return (
    <ul aria-label={copy.imagesLabel} className={cn("mt-3.5 grid gap-2", large ? "grid-cols-1" : "grid-cols-2")}>
      {images.map((id, index) => (
        <li key={id}>
          <a
            href={imageSrc(id)}
            target="_blank"
            rel="noopener"
            className="block overflow-hidden rounded-md border border-line bg-surface-alt"
          >
            {/* Plain <img>: our own private route, which next/image can't fetch with the member's cookie. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageSrc(id)}
              alt={copy.imageAlt(index + 1, images.length, thread.author.name)}
              loading="lazy"
              className={cn("w-full", large ? "max-h-96 object-contain" : "aspect-square object-cover")}
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

const FEED_MAX_IMAGES = 4;

/**
 * A thread's images in the feed, laid out like a social feed post: edge to
 * edge across the card, one image shown large, two side by side, three as
 * one wide image over two, four as a 2 x 2 grid. Each leads to the thread.
 */
export function FeedImages({ thread, href }: { thread: ThreadView; href: string }) {
  const { images } = thread;
  if (images.length === 0) return null;
  const shown = images.slice(0, FEED_MAX_IMAGES);
  const hidden = images.length - shown.length;
  const count = shown.length;
  return (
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
            <Link href={href} className="block bg-surface-alt">
              {/* Plain <img>: our own private route, which next/image can't fetch with the member's cookie. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageSrc(id)}
                alt={copy.imageAlt(index + 1, images.length, thread.author.name)}
                loading="lazy"
                className={cn(
                  "w-full object-cover",
                  count === 1 ? "max-h-[32rem] min-h-48" : wide ? "aspect-[2/1]" : "aspect-square",
                )}
              />
              {more && (
                <span
                  aria-hidden
                  className="absolute inset-0 grid place-items-center bg-ink/55 text-h3 font-extrabold text-surface"
                >
                  +{hidden}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Like button: a plain form so it works without client JavaScript. */
export function LikeButton({ thread, canLike }: { thread: ThreadView; canLike: boolean }) {
  const label = copy.like(thread.likeCount);
  const body = (
    <>
      <Heart aria-hidden className={cn("size-4", thread.likedByMe && "fill-current")} />
      {label}
    </>
  );
  const classes = cn(
    "inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-small font-bold",
    thread.likedByMe ? "text-orange-strong" : "text-muted",
  );
  if (!canLike) return <span className={classes}>{body}</span>;
  return (
    <form action={likeAction}>
      <input type="hidden" name="threadId" value={thread.id} />
      <button
        type="submit"
        aria-pressed={thread.likedByMe}
        aria-label={`${thread.likedByMe ? copy.unlikeAction : copy.likeAction}. ${label}`}
        className={cn(classes, "cursor-pointer hover:text-brand")}
      >
        {body}
      </button>
    </form>
  );
}

/**
 * A thread's poll. Each choice is a plain form, so voting works without
 * client JavaScript. Results (bars and percentages) show once the viewer has
 * voted, and always to the author.
 */
export function ThreadPoll({ threadId, poll }: { threadId: number; poll: PollView }) {
  return (
    <section aria-label={copy.poll.label} className="mt-3.5 grid gap-2">
      <ul className="grid gap-2">
        {poll.options.map((option) => {
          const mine = option.id === poll.myOptionId;
          const percent = pollPercent(option.votes, poll.totalVotes);
          const result = poll.showResults ? `, ${percent}%, ${copy.poll.votes(option.votes)}` : "";
          return (
            <li key={option.id}>
              <form action={voteAction}>
                <input type="hidden" name="threadId" value={threadId} />
                <input type="hidden" name="optionId" value={option.id} />
                <button
                  type="submit"
                  aria-pressed={mine}
                  aria-label={`${option.label}${result}${mine ? `, ${copy.poll.yourVote}` : ""}`}
                  className={cn(
                    "relative flex min-h-11 w-full cursor-pointer items-center overflow-hidden rounded-md border bg-surface px-3 text-left text-small font-bold text-ink hover:border-brand",
                    mine ? "border-brand" : "border-line",
                  )}
                >
                  {poll.showResults && (
                    <span
                      aria-hidden
                      className={cn("absolute inset-y-0 left-0", mine ? "bg-brand-soft" : "bg-surface-alt")}
                      style={{ width: `${percent}%` }}
                    />
                  )}
                  <span className="relative flex w-full min-w-0 items-center justify-between gap-3 py-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      {mine && <Check aria-hidden className="size-4 shrink-0 text-brand" />}
                      <span className="break-words">{option.label}</span>
                    </span>
                    {poll.showResults && <span className="shrink-0 text-muted">{percent}%</span>}
                  </span>
                </button>
              </form>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">
        {copy.poll.votes(poll.totalVotes)} · {poll.myOptionId === null ? copy.poll.pick : copy.poll.voted}
      </p>
    </section>
  );
}

/**
 * Rough check for text that the three-line clamp in the feed will cut off.
 * Wider screens fit about twice as much on a line, so "short" text there
 * hides the link from the small breakpoint up.
 */
const bodySize = (body: string): "short" | "medium" | "long" => {
  const lines = body.split("\n").length;
  if (body.length > 320 || lines > 3) return "long";
  return body.length > 140 ? "medium" : "short";
};

export function ThreadCard({ thread, canLike }: { thread: ThreadView; canLike: boolean }) {
  return (
    <article className={cn(portalCardClasses, "p-5 max-sm:p-4")} aria-labelledby={`thread-${thread.id}`}>
      <div className="flex items-start justify-between gap-3">
        <AuthorLine author={thread.author} createdAt={thread.createdAt} />
        {thread.category && <Badge>{thread.category.name}</Badge>}
      </div>
      <h3 id={`thread-${thread.id}`} className="mt-3.5 text-h3 text-ink">
        <Link href={`/doctor-talk/${thread.id}`} className="hover:text-brand">
          {thread.title}
        </Link>
      </h3>
      <p className="mt-1.5 line-clamp-3 text-small whitespace-pre-line text-muted">
        <LinkedText text={thread.body} />
      </p>
      {bodySize(thread.body) !== "short" && (
        <Link
          href={`/doctor-talk/${thread.id}`}
          className={cn(
            "mt-0.5 inline-block text-small font-bold text-ink hover:text-brand hover:underline",
            bodySize(thread.body) === "medium" && "sm:hidden",
          )}
        >
          {copy.seeMore}
          <span className="sr-only">: {thread.title}</span>
        </Link>
      )}
      <FeedImages thread={thread} href={`/doctor-talk/${thread.id}`} />
      {thread.poll && <ThreadPoll threadId={thread.id} poll={thread.poll} />}
      <div className="mt-3 flex items-center gap-3 border-t border-line pt-2">
        <LikeButton thread={thread} canLike={canLike} />
        <Link
          href={`/doctor-talk/${thread.id}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-small font-bold text-muted hover:text-brand"
        >
          <MessageCircle aria-hidden className="size-4" />
          {copy.reply.count(thread.replyCount)}
        </Link>
      </div>
    </article>
  );
}
