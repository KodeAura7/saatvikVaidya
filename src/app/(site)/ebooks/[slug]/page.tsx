import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EbookAction } from "@/components/site/ebooks/ebook-action";
import { EbookCover } from "@/components/site/ebooks/ebook-cover";
import { PausedNote } from "@/components/site/ebooks/paused-note";
import { ebooks as copy } from "@/content/ebooks";
import { formatPaise } from "@/lib/format";
import { formatFileSize } from "@/lib/verification";
import { effectiveRole, getSession } from "@/server/auth/session";
import { getEbookBySlug } from "@/server/ebooks/ebooks";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function load(slug: string) {
  if (slug.length > 120 || !slugPattern.test(slug)) return null;
  const session = await getSession();
  const viewer = session ? { id: session.user.id, role: effectiveRole(session, "catalogue") } : null;
  return getEbookBySlug(slug, viewer);
}

export async function generateMetadata({ params }: PageProps<"/ebooks/[slug]">): Promise<Metadata> {
  const book = await load((await params).slug);
  return book ? { title: book.title, description: book.description.slice(0, 160) } : {};
}

/** One ebook: cover, description, price and what this reader can do. */
export default async function EbookPage({ params }: PageProps<"/ebooks/[slug]">) {
  const book = await load((await params).slug);
  if (!book) notFound();

  return (
    <div lang="en" className="academy">
      <div className="container ac-ebook-detail">
        <Link href="/ebooks" className="ac-back">
          ← {copy.back}
        </Link>
        <div className="ac-ebook-layout">
          <EbookCover src={book.cover} className="ac-ebook-cover" />
          <div className="ac-panel ac-ebook-info">
            <div className="ac-imprint">
              <i />
              {copy.eyebrow}
            </div>
            <h1>{book.title}</h1>
            {book.author && <p className="ac-tile-meta">{copy.by(book.author)}</p>}
            <p className="ac-ebook-price">
              {book.isFree ? (
                <span className="ac-tile-status">{copy.free}</span>
              ) : (
                <>
                  <strong>{formatPaise(book.pricePaise)}</strong>
                  <span className="ac-tile-meta">{copy.priceNote}</span>
                </>
              )}
              {book.owned && <span className="ac-tile-status">{copy.owned}</span>}
              {book.fileSizeBytes !== null && (
                <span className="ac-tile-meta">{copy.pdf(formatFileSize(book.fileSizeBytes))}</span>
              )}
            </p>
            {book.paused && book.access !== "paused" && book.access !== "buy" && (
              <PausedNote>{copy.actions.pausedLine}</PausedNote>
            )}
            {book.awaitingPaymentOrderId ? (
              <div className="ac-shelf-note">
                <div>
                  <h2>{copy.actions.awaitingTitle}</h2>
                  <p>{copy.actions.awaitingText}</p>
                  <Link href={`/checkout/pay/${book.awaitingPaymentOrderId}`} className="ac-btn">
                    {copy.actions.awaitingPay}
                  </Link>
                </div>
              </div>
            ) : (
              <EbookAction
                ebookId={book.id}
                slug={book.slug}
                title={book.title}
                access={book.access}
                paused={book.paused}
                className="sm:w-fit"
              />
            )}
            <div className="ac-ebook-description">{book.description}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
