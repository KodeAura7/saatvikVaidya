import { Fragment } from "react";
import Link from "next/link";
import { BadgeCheck, Check, Heart, MessageCircle, Pin, PinOff } from "lucide-react";
import {
  adminPinAction,
  likeAction,
  profilePinAction,
  voteAction,
} from "@/app/(site)/doctor-talk/actions";
import { ShareButton } from "@/components/share-button";
import { share as shareCopy } from "@/content/share";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import {
  pollPercent,
  profilePinLimit,
  profilePath,
  splitLinks,
  type PollView,
  type ThreadAuthor,
  type ThreadView,
} from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { portalCardClasses } from "../portal/page-hero";
import { FeedImages } from "./image-viewer";
import { LinkCard } from "./link-card";
import { CommentsButton } from "./comments-sheet";

/**
 * The author's avatar, name and time. A verified doctor's avatar and name
 * open their profile (where members follow them).
 */
export function AuthorLine({
  author,
  createdAt,
}: {
  author: ThreadAuthor;
  createdAt: string;
}) {
  const href = author.isDoctor ? profilePath(author.id) : null;
  return (
    <div className="flex items-center gap-2.5">
      {href ? (
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className="shrink-0 rounded-[9px]"
        >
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
            <BadgeCheck
              aria-label={copy.doctorBadge}
              role="img"
              className="size-4 shrink-0 fill-orange-strong text-orange-strong [&_path:last-child]:stroke-surface"
            />
          )}
        </p>
        <p className="text-xs text-muted">
          <time dateTime={createdAt}>
            {formatDateTime(new Date(createdAt))}
          </time>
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

/** Like button: a plain form so it works without client JavaScript. */
export function LikeButton({
  thread,
  canLike,
}: {
  thread: ThreadView;
  canLike: boolean;
}) {
  const label = copy.like(thread.likeCount);
  const body = (
    <>
      <Heart
        aria-hidden
        className={cn("size-4", thread.likedByMe && "fill-current")}
      />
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
export function ThreadPoll({
  threadId,
  poll,
}: {
  threadId: number;
  poll: PollView;
}) {
  return (
    <section aria-label={copy.poll.label} className="mt-3.5 grid gap-2">
      <ul className="grid gap-2">
        {poll.options.map((option) => {
          const mine = option.id === poll.myOptionId;
          const percent = pollPercent(option.votes, poll.totalVotes);
          const result = poll.showResults
            ? `, ${percent}%, ${copy.poll.votes(option.votes)}`
            : "";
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
                      className={cn(
                        "absolute inset-y-0 left-0",
                        mine ? "bg-brand-soft" : "bg-surface-alt",
                      )}
                      style={{ width: `${percent}%` }}
                    />
                  )}
                  <span className="relative flex w-full min-w-0 items-center justify-between gap-3 py-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      {mine && (
                        <Check
                          aria-hidden
                          className="size-4 shrink-0 text-brand"
                        />
                      )}
                      <span className="break-words">{option.label}</span>
                    </span>
                    {poll.showResults && (
                      <span className="shrink-0 text-muted">{percent}%</span>
                    )}
                  </span>
                </button>
              </form>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">
        {copy.poll.votes(poll.totalVotes)} ·{" "}
        {poll.myOptionId === null ? copy.poll.pick : copy.poll.voted}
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

/** A small Pin / Unpin button: a plain form, so it works without client JavaScript. */
function PinButton({
  action,
  threadId,
  pinned,
  label,
  disabled,
  title,
}: {
  action: (formData: FormData) => Promise<void>;
  threadId: number;
  pinned: boolean;
  label: string;
  disabled?: boolean;
  title?: string;
}) {
  const Icon = pinned ? PinOff : Pin;
  return (
    <form action={action} className="ml-auto">
      <input type="hidden" name="threadId" value={threadId} />
      <input type="hidden" name="intent" value={pinned ? "unpin" : "pin"} />
      <button
        type="submit"
        disabled={disabled}
        title={title}
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-small font-bold text-muted hover:text-brand disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon aria-hidden className="size-4" />
        {label}
      </button>
    </form>
  );
}

export function ThreadCard({
  thread,
  canLike,
  context = "feed",
  isAdmin = false,
  canProfilePin = false,
  profilePinFull = false,
}: {
  thread: ThreadView;
  canLike: boolean;
  /** Where the card is shown: the Dr. Talk feed or an author's profile (which pins differently). */
  context?: "feed" | "profile";
  /** The viewer is an admin who may pin talks to the top of Dr. Talk. */
  isAdmin?: boolean;
  /** The viewer is the author, on their own profile: they may pin to it. */
  canProfilePin?: boolean;
  /** The author already pinned the most talks they may. */
  profilePinFull?: boolean;
}) {
  const pinnedHere =
    context === "profile" ? thread.profilePinned : thread.pinned;
  return (
    <article
      className={cn(portalCardClasses, "p-5 max-sm:p-4")}
      aria-labelledby={`thread-${thread.id}`}
    >
      {pinnedHere && (
        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-orange-strong">
          <Pin aria-hidden className="size-3.5" />
          {context === "profile" ? copy.pin.pinnedOnProfile : copy.pin.pinned}
        </p>
      )}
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
      {thread.link ? <LinkCard thread={thread} /> : <FeedImages thread={thread} />}
      {thread.poll && <ThreadPoll threadId={thread.id} poll={thread.poll} />}
      <div className="mt-3 flex items-center gap-3 border-t border-line pt-2">
        <LikeButton thread={thread} canLike={canLike} />
        {canLike ? (
          <CommentsButton
            threadId={thread.id}
            title={thread.title}
            replyCount={thread.replyCount}
          />
        ) : (
          <Link
            href={`/doctor-talk/${thread.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 text-small font-bold text-muted hover:text-brand"
          >
            <MessageCircle aria-hidden className="size-4" />
            {copy.reply.count(thread.replyCount)}
          </Link>
        )}
        <ShareButton
          path={`/doctor-talk/${thread.id}`}
          title={thread.title}
          text={shareCopy.talkText(thread.title)}
        />
        {isAdmin && context === "feed" && (
          <PinButton
            action={adminPinAction}
            threadId={thread.id}
            pinned={thread.pinned}
            label={thread.pinned ? copy.pin.adminUnpin : copy.pin.adminPin}
          />
        )}
        {canProfilePin && context === "profile" && (
          <PinButton
            action={profilePinAction}
            threadId={thread.id}
            pinned={thread.profilePinned}
            label={thread.profilePinned ? copy.pin.profileUnpin : copy.pin.profilePin}
            disabled={!thread.profilePinned && profilePinFull}
            title={!thread.profilePinned && profilePinFull ? copy.pin.limitReached(profilePinLimit) : undefined}
          />
        )}
      </div>
    </article>
  );
}
