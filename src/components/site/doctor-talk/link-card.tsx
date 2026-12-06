import { ExternalLink, Link2 } from "lucide-react";
import type { ThreadView } from "@/lib/threads";
import { threads as copy } from "@/content/threads";

/**
 * The link shared with a talk: its thumbnail (saved with the talk), the page
 * title and the site name. The whole card opens the link in a new tab. The
 * link comes from a member, so search engines are told not to follow it and
 * the new tab gets no access to this page.
 */
export function LinkCard({ thread }: { thread: ThreadView }) {
  const link = thread.link;
  if (!link) return null;
  const thumbnail = thread.images[0];
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
      aria-label={`${copy.linkCard.open(link.host)}${link.title ? `: ${link.title}` : ""} ${copy.newTab}`}
      className="mt-3.5 block overflow-hidden rounded-lg border border-line bg-surface-alt transition hover:border-brand"
    >
      {thumbnail !== undefined && (
        // A saved copy served by /api/thread-images, so next/image doesn't apply.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/thread-images/${thumbnail}`}
          alt=""
          loading="lazy"
          className="aspect-video w-full bg-surface-alt object-cover"
        />
      )}
      <span className="flex items-center gap-2.5 px-3.5 py-2.5">
        <Link2 aria-hidden className="size-4 shrink-0 text-brand" />
        <span className="min-w-0 flex-1">
          {link.title && (
            <span className="line-clamp-2 block text-small font-extrabold text-ink">
              {link.title}
            </span>
          )}
          <span className="block truncate text-xs text-muted">{link.host}</span>
        </span>
        <ExternalLink aria-hidden className="size-4 shrink-0 text-muted" />
      </span>
    </a>
  );
}
