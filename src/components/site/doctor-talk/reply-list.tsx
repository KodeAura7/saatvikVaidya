import { cn } from "@/lib/cn";
import type { ReplyView } from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { portalCardClasses } from "../portal/page-hero";
import { AuthorLine, LinkedText } from "./thread-card";
import { MoreReplies } from "./more-replies";
import { ReplyMedia } from "./media-views";
import { ReplyMenu } from "./post-menu";
import { ReplyGroup, ReplyToButton } from "./thread-forms";

// A thread's replies with the replies to them indented underneath, one level
// deep. Used on the thread page (each top-level reply as a card) and in the
// replies sheet over the feed (a plain list, as in a social app).

type ListProps = {
  replies: ReplyView[];
  /** May the viewer reply (a verified doctor)? Shows each reply's "Reply" link. */
  writer: boolean;
  threadId: number;
  /** Called after a reply to a reply is saved. */
  onPosted?: () => void;
  variant?: "cards" | "plain";
  /** Where the next page of top-level replies starts; null or absent at the end. */
  nextCursor?: string | null;
  /** An empty list shows nothing (a "load more" page), not "No replies yet". */
  quietWhenEmpty?: boolean;
};

export function ReplyList({
  replies,
  writer,
  threadId,
  onPosted,
  variant = "cards",
  nextCursor = null,
  quietWhenEmpty = false,
}: ListProps) {
  if (replies.length === 0)
    return quietWhenEmpty ? null : <p className="text-small text-muted">{copy.reply.none}</p>;
  const cards = variant === "cards";
  return (
    <>
    <ul className={cn("grid", cards ? "gap-3" : "gap-5", quietWhenEmpty && "mt-3")}>
      {replies.map((reply) => (
        <li key={reply.id} className={cn(cards && `${portalCardClasses} p-4`)}>
          <ReplyItem
            reply={reply}
            writer={writer}
            threadId={threadId}
            onPosted={onPosted}
          />
        </li>
      ))}
    </ul>
    {nextCursor && (
      <MoreReplies
        threadId={threadId}
        cursor={nextCursor}
        writer={writer}
        variant={variant}
        onPosted={onPosted}
      />
    )}
    </>
  );
}

/** One reply's author and text, with its "Reply" link for verified doctors. */
function ReplyBody({
  reply,
  writer,
  nested,
}: {
  reply: ReplyView;
  writer: boolean;
  nested?: boolean;
}) {
  return (
    <>
      <AuthorLine author={reply.author} createdAt={reply.createdAt} />
      <p className="mt-2.5 pl-10.5 text-small whitespace-pre-line text-ink max-sm:pl-0">
        <LinkedText text={reply.body} />
      </p>
      <ReplyMedia media={reply.media} authorName={reply.author.name} />
      <div className="-mb-2 flex flex-wrap gap-2 pl-9.5 max-sm:-ml-1 max-sm:pl-0">
        {writer && <ReplyToButton authorName={reply.author.name} mention={nested} />}
        <ReplyMenu replyId={reply.id} authorId={reply.author.id} authorName={reply.author.name} />
      </div>
    </>
  );
}

/** A top-level reply and the replies to it, indented underneath. */
function ReplyItem({
  reply,
  writer,
  threadId,
  onPosted,
}: {
  reply: ReplyView;
  writer: boolean;
  threadId: number;
  onPosted?: () => void;
}) {
  const content = (
    <>
      <ReplyBody reply={reply} writer={writer} />
      {reply.replies.length > 0 && (
        <ul
          aria-label={copy.reply.nestedLabel(reply.author.name)}
          className="mt-3 ml-10.5 grid gap-3 border-l-2 border-line pl-4 max-sm:ml-1 max-sm:pl-3"
        >
          {reply.replies.map((child) => (
            <li key={child.id}>
              <ReplyBody reply={child} writer={writer} nested />
            </li>
          ))}
        </ul>
      )}
    </>
  );
  if (!writer) return content;
  return (
    <ReplyGroup
      threadId={threadId}
      parent={{ id: reply.id, authorName: reply.author.name }}
      onPosted={onPosted}
    >
      {content}
    </ReplyGroup>
  );
}
