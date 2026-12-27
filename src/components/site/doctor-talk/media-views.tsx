import type { ReplyView, ThreadView } from "@/lib/threads";
import { threads as copy } from "@/content/threads";

// Uploaded video on a post, and photos or a video on a reply. Files are
// private: they come from /api/thread-images and /api/thread-reply-media,
// which check who may see them (held and restricted posts included) and
// stream videos with byte ranges. The video loads its first frame only.

/** A post's uploaded video, with the browser's own controls. */
export function PostVideo({ thread }: { thread: ThreadView }) {
  if (thread.videos.length === 0) return null;
  return (
    <div className="-mx-5 mt-3.5 overflow-hidden bg-ink max-sm:-mx-4" data-testid="post-video">
      {thread.videos.map((id) => (
        <video
          key={id}
          controls
          playsInline
          preload="metadata"
          src={`/api/thread-images/${id}`}
          aria-label={copy.media.videoLabel(thread.author.name)}
          className="max-h-[32rem] w-full"
        />
      ))}
    </div>
  );
}

/** Photos or the video attached to a reply. */
export function ReplyMedia({ media, authorName }: { media: ReplyView["media"]; authorName: string }) {
  if (media.length === 0) return null;
  return (
    <ul className="mt-2.5 flex flex-wrap gap-2 pl-10.5 max-sm:pl-0" data-testid="reply-media">
      {media.map((item, index) => (
        <li key={item.id} className="max-w-full">
          {item.kind === "video" ? (
            <video
              controls
              playsInline
              preload="metadata"
              src={`/api/thread-reply-media/${item.id}`}
              aria-label={copy.media.replyVideo(authorName)}
              className="max-h-72 max-w-full rounded-md bg-ink"
            />
          ) : (
            // A private file served by /api/thread-reply-media, so next/image doesn't apply.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/thread-reply-media/${item.id}`}
              alt={copy.media.replyPhoto(index + 1, authorName)}
              loading="lazy"
              className="max-h-72 max-w-full rounded-md border border-line object-cover"
            />
          )}
        </li>
      ))}
    </ul>
  );
}
