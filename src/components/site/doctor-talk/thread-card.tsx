import { Fragment } from "react";
import Link from "next/link";
import { Check, Heart, Pin, PinOff } from "lucide-react";
import {
  adminPinAction,
  likeAction,
  profilePinAction,
  saveAction,
  voteAction,
} from "@/app/(site)/doctor-talk/actions";
import { ShareButton } from "@/components/share-button";
import { share as shareCopy } from "@/content/share";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { tagFeedHref } from "@/lib/tags";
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
import { DsCheck, DsComment, DsHeart, DsPoll, DsSave } from "./ds-icons";
import { FeedImages } from "./image-viewer";
import { PostVideo } from "./media-views";
import { LinkCard } from "./link-card";
import { ExpandableBody } from "./expandable-body";
import { CommentsButton } from "./comments-sheet";
import { FollowButton } from "./follow-button";
import { PostMenu } from "./post-menu";
import { MoveToCollection } from "./saved-collections";

/** The tick next to a verified name: identity verified by our team, nothing more. */
function IdentityTick({ author }: { author: ThreadAuthor }) {
  if (!author.verified) return null;
  const label = author.isDoctor ? copy.doctorBadge : copy.identity.verifiedTitle;
  return (
    <span className="ds-verified" role="img" aria-label={label} title={copy.identity.verifiedTitle}>
      <DsCheck />
    </span>
  );
}

/**
 * The line under a name: readable category ("Ayurveda Doctor"), the role the
 * member wrote, and "self-declared" while our team has not verified it.
 * The official account shows its own name instead of a category. Nothing
 * private (phone, email) is ever part of it.
 */
export function IdentityLine({ author }: { author: ThreadAuthor }) {
  const parts = [author.official ? copy.identity.official : author.categoryLabel, author.roleText].filter(
    (part): part is string => Boolean(part),
  );
  if (parts.length === 0 && !author.selfDeclared) return null;
  return (
    <small className="tf-id-line" data-identity>
      {copy.identity.roleLine(parts)}
      {author.selfDeclared && (
        <>
          {parts.length > 0 ? " " : ""}
          <span className="tf-self" title={copy.identity.selfDeclaredTitle}>
            ({copy.identity.selfDeclared})
          </span>
        </>
      )}
    </small>
  );
}

/** Name, verified tick and the Official pill of a staff account. */
function IdentityName({ author, href }: { author: ThreadAuthor; href: string | null }) {
  return (
    <b className="tf-id-top">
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
      <IdentityTick author={author} />
      {author.official && <span className="tf-official">{copy.identity.officialBadge}</span>}
    </b>
  );
}

/**
 * The author of a comment or reply: avatar, name, identity line and time. A
 * verified doctor's avatar and name open their profile (where members follow them).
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
        <Link href={href} tabIndex={-1} aria-hidden className="shrink-0 rounded-[9px]">
          <Avatar name={author.name} size="sm" decorative />
        </Link>
      ) : (
        <Avatar name={author.name} size="sm" decorative />
      )}
      <div className="ds-person min-w-0 text-small font-extrabold text-ink">
        <IdentityName author={author} href={href} />
        <IdentityLine author={author} />
        <small className="font-normal text-muted">
          <time dateTime={createdAt}>{formatDateTime(new Date(createdAt))}</time>
        </small>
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
    <form action={action}>
      <input type="hidden" name="threadId" value={threadId} />
      <input type="hidden" name="intent" value={pinned ? "unpin" : "pin"} />
      <button
        type="submit"
        disabled={disabled}
        title={title}
      >
        <Icon aria-hidden className="size-4" />
        <span>{label}</span>
      </button>
    </form>
  );
}

/** "Dr. Abhishek Kumar" → "AK" for the avatar circle. */
function initialsOf(name: string): string {
  const words = name.replace(/\b(dr|ayurvedacharya|vaidya)\.?\s/gi, "").trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/** Like button in the v10 feed look: a plain form, so it works without client JavaScript. */
function DsLikeButton({ thread, canLike }: { thread: ThreadView; canLike: boolean }) {
  const label = copy.like(thread.likeCount);
  const body = (
    <>
      <DsHeart />
      <span>{copy.likeShort}</span>
      <small>{thread.likeCount}</small>
    </>
  );
  if (!canLike)
    return (
      <button type="button" disabled data-ds="like" aria-label={label}>
        {body}
      </button>
    );
  return (
    <form action={likeAction}>
      <input type="hidden" name="threadId" value={thread.id} />
      <button
        type="submit"
        data-ds="like"
        aria-pressed={thread.likedByMe}
        aria-label={`${thread.likedByMe ? copy.unlikeAction : copy.likeAction}. ${label}`}
      >
        {body}
      </button>
    </form>
  );
}

/** Save / Saved in the v10 feed look: a plain form, so it works without client JavaScript. */
function DsSaveButton({ thread }: { thread: ThreadView }) {
  const saved = thread.savedByMe;
  return (
    <form action={saveAction}>
      <input type="hidden" name="threadId" value={thread.id} />
      <input type="hidden" name="intent" value={saved ? "unsave" : "save"} />
      <button
        type="submit"
        data-ds="save"
        aria-pressed={saved}
        aria-label={saved ? copy.save.unsaveAction : copy.save.saveAction}
      >
        <DsSave />
        <span>{saved ? copy.save.saved : copy.save.save}</span>
      </button>
    </form>
  );
}

/**
 * A thread's poll in the v10 look. Each choice is a plain form, so voting
 * works without client JavaScript. Results (bars and percentages) show once
 * the viewer has voted, and always to the author.
 */
function DsThreadPoll({ threadId, poll }: { threadId: number; poll: PollView }) {
  return (
    <section aria-label={copy.poll.label} className="ds-poll">
      <strong>
        <DsPoll /> {copy.poll.title}
      </strong>
      <p>{copy.poll.chooseOne}</p>
      {poll.options.map((option) => {
        const mine = option.id === poll.myOptionId;
        const percent = pollPercent(option.votes, poll.totalVotes);
        const result = poll.showResults
          ? `, ${percent}%, ${copy.poll.votes(option.votes)}`
          : "";
        return (
          <form key={option.id} action={voteAction}>
            <input type="hidden" name="threadId" value={threadId} />
            <input type="hidden" name="optionId" value={option.id} />
            <button
              type="submit"
              className="dt-ballot ds-ballot"
              aria-pressed={mine}
              aria-label={`${option.label}${result}${mine ? `, ${copy.poll.yourVote}` : ""}`}
            >
              {poll.showResults && (
                <i className="ds-pollfill" style={{ width: `${percent}%` }} />
              )}
              <span className="ds-dot" />
              <span>{option.label}</span>
              {poll.showResults && <b>{percent}%</b>}
            </button>
          </form>
        );
      })}
      <small>
        {copy.poll.votes(poll.totalVotes)} ·{" "}
        {poll.myOptionId === null ? copy.poll.pick : copy.poll.voted}
      </small>
    </section>
  );
}

function AuthorFace({ author, meta }: { author: ThreadAuthor; meta: string }) {
  return (
    <>
      <span className="ds-avatar ds-doctor" aria-hidden>
        {initialsOf(author.name)}
      </span>
      <span className="ds-person">
        <b className="tf-id-top">
          {author.name}
          <IdentityTick author={author} />
          {author.official && <span className="tf-official">{copy.identity.officialBadge}</span>}
        </b>
        <IdentityLine author={author} />
        <small>{meta}</small>
      </span>
    </>
  );
}

/** One thread in the Dr. Talk feed (the client's v10 `.ds-card`). */
export function ThreadCard({
  thread,
  canLike,
  context = "feed",
  isAdmin = false,
  canProfilePin = false,
  profilePinFull = false,
  detail = false,
  viewerId,
  saved = false,
  collections = [],
  savedBack = "/doctor-talk?feed=saved",
}: {
  thread: ThreadView;
  /** The thread's own page: h1 title, the whole body, and the reply count as plain text. */
  detail?: boolean;
  canLike: boolean;
  /** Where the card is shown: the Dr. Talk feed or an author's profile (which pins differently). */
  context?: "feed" | "profile";
  /** The viewer is an admin who may pin talks to the top of Dr. Talk. */
  isAdmin?: boolean;
  /** The viewer is the author, on their own profile: they may pin to it. */
  canProfilePin?: boolean;
  /** The author already pinned the most talks they may. */
  profilePinFull?: boolean;
  /** The signed-in viewer; the author of the talk may delete it, and so may an admin. */
  viewerId?: string;
  /** On the Saved tab: show which collection the post is in and let the member move it. */
  saved?: boolean;
  /** The member's collections, for "Move to collection" on the Saved tab. */
  collections?: { id: number; name: string }[];
  /** The Saved view to come back to after moving a post. */
  savedBack?: string;
}) {
  const pinnedHere =
    context === "profile" ? thread.profilePinned : thread.pinned;
  const metaLine = [thread.category?.name, formatDateTime(new Date(thread.createdAt))]
    .filter(Boolean)
    .join(" · ");
  return (
    <article
      className="ds-card ds-panel"
      aria-labelledby={`thread-${thread.id}`}
      data-official={thread.author.official ? "true" : undefined}
    >
      {thread.whyKey && copy.feed.why[thread.whyKey] && (
        <small className="tf-why" data-why={thread.whyKey}>
          {copy.feed.why[thread.whyKey]}
        </small>
      )}
      {pinnedHere && (
        <small className="dt-credit">
          {context === "profile" ? copy.pin.pinnedOnProfile : copy.pin.pinned}
        </small>
      )}
      {thread.held && (
        <small className="dt-credit font-bold">{copy.held.status[thread.held.status]}</small>
      )}
      {thread.clinicalCase && (
        <small className="dt-credit font-bold" title={copy.clinical.badgeTitle} data-testid="clinical-badge">
          {copy.clinical.badge}
        </small>
      )}
      {thread.commentsClosed && !thread.held && (
        <small className="dt-credit">{copy.comments.closedBadge}</small>
      )}
      <header className="ds-by">
        {thread.author.isDoctor ? (
          <Link
            href={profilePath(thread.author.id)}
            className="ds-author"
            title={copy.people.viewProfile(thread.author.name)}
          >
            <AuthorFace author={thread.author} meta={metaLine} />
          </Link>
        ) : (
          <span className="ds-author">
            <AuthorFace author={thread.author} meta={metaLine} />
          </span>
        )}
        {viewerId !== undefined && !thread.held && (
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {thread.author.followable && thread.author.id !== viewerId && (
              <FollowButton
                userId={thread.author.id}
                name={thread.author.name}
                following={thread.authorFollowedByMe}
                size="sm"
              />
            )}
            <PostMenu
              threadId={thread.id}
              authorId={thread.author.id}
              authorName={thread.author.name}
              ownPost={thread.author.id === viewerId}
              canDelete={isAdmin || thread.author.id === viewerId}
              commentsClosed={thread.commentsClosed}
              canCloseComments={thread.author.id === viewerId}
              fromDetail={detail}
            />
          </div>
        )}
      </header>
      {detail ? (
        <h1 id={`thread-${thread.id}`}>{thread.title}</h1>
      ) : (
        <h2 id={`thread-${thread.id}`}>{thread.title}</h2>
      )}
      {detail ? (
        <div className="ds-excerpt">
          <p className="ds-body">
            <LinkedText text={thread.body} />
          </p>
        </div>
      ) : (
        <ExpandableBody
          id={thread.id}
          title={thread.title}
          long={bodySize(thread.body) !== "short"}
        >
          <LinkedText text={thread.body} />
        </ExpandableBody>
      )}
      {thread.link ? <LinkCard thread={thread} /> : <FeedImages thread={thread} />}
      <PostVideo thread={thread} />
      {thread.poll && <DsThreadPoll threadId={thread.id} poll={thread.poll} />}
      {thread.tags.length > 0 && (
        <ul className="ds-tags" aria-label={copy.tags.listLabel}>
          {thread.tags.map((tag) => (
            <li key={tag.id}>
              {canLike ? (
                <Link href={tagFeedHref(tag.id)} className="ds-tag" aria-label={copy.tags.openTag(tag.name)}>
                  {tag.name}
                </Link>
              ) : (
                <span className="ds-tag">{tag.name}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <footer className="ds-tools">
        <DsLikeButton thread={thread} canLike={canLike} />
        {detail ? (
          <span className="ds-tool-link">
            <DsComment />
            <span>{copy.reply.count(thread.replyCount)}</span>
          </span>
        ) : canLike ? (
          <CommentsButton
            ds
            threadId={thread.id}
            title={thread.title}
            replyCount={thread.replyCount}
          />
        ) : (
          <Link href={`/doctor-talk/${thread.id}`} className="ds-tool-link">
            <DsComment />
            <span>{copy.reply.count(thread.replyCount)}</span>
          </Link>
        )}
        <ShareButton
          ds
          path={`/doctor-talk/${thread.id}`}
          // A restricted or held post never puts its words in a shared link.
          title={thread.clinicalCase || thread.held ? shareCopy.restrictedTitle : thread.title}
          text={thread.clinicalCase || thread.held ? shareCopy.restrictedText : shareCopy.talkText(thread.title)}
        />
        {canLike && <DsSaveButton thread={thread} />}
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
      </footer>
      {saved && viewerId !== undefined && (
        <MoveToCollection
          threadId={thread.id}
          collectionId={thread.collectionId}
          collections={collections}
          back={savedBack}
        />
      )}
    </article>
  );
}
