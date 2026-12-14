import Link from "next/link";
import { ebooks as copy } from "@/content/ebooks";
import { ebookHref } from "@/lib/ebooks";
import { formatPaise } from "@/lib/format";
import type { EbookView } from "@/server/ebooks/ebooks";
import { EbookAction } from "./ebook-action";
import { EbookCover } from "./ebook-cover";

/** A book on /ebooks in the v10 Academy tile style (`.ac-tile`), with the real buy / download control under it. */
export function EbookShelfCard({ ebook }: { ebook: EbookView }) {
  return (
    <li className="ac-card ac-tile ac-ebook">
      <Link className="ac-tile-link" href={ebookHref(ebook.slug)} tabIndex={-1} aria-hidden>
        <div className="ac-art ac-ebook-art">
          <EbookCover src={ebook.cover} />
        </div>
      </Link>
      <div className="ac-tile-copy">
        {ebook.owned && <span className="ac-tile-status">{copy.owned}</span>}
        <h2 className="ac-ebook-title">
          <Link href={ebookHref(ebook.slug)}>{ebook.title}</Link>
        </h2>
        {ebook.author && <span className="ac-tile-meta">{copy.by(ebook.author)}</span>}
        <div className="ac-tile-bottom">
          <span>{ebook.isFree ? copy.free : formatPaise(ebook.pricePaise)}</span>
        </div>
        <EbookAction
          ebookId={ebook.id}
          slug={ebook.slug}
          title={ebook.title}
          access={ebook.access}
          paused={ebook.paused}
          className="ac-ebook-action"
        />
      </div>
    </li>
  );
}
