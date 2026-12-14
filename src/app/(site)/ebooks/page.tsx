import type { Metadata } from "next";
import Link from "next/link";
import { EbookShelfCard } from "@/components/site/ebooks/ebook-shelf-card";
import { PausedNote } from "@/components/site/ebooks/paused-note";
import { ebooks as copy } from "@/content/ebooks";
import { effectiveRole, getSession } from "@/server/auth/session";
import { getSetting } from "@/server/content/settings";
import { listEbooks } from "@/server/ebooks/ebooks";

export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
};

/**
 * Ebooks: every active book, with a download (free, or bought), sign-in or
 * "Add to cart" for each reader. Read on every visit, so a purchase or a
 * switch change shows straight away.
 */
export default async function EbooksPage() {
  const session = await getSession();
  const viewer = session
    ? { id: session.user.id, role: effectiveRole(session, "catalogue") }
    : null;
  const [books, downloads] = await Promise.all([
    listEbooks(viewer),
    getSetting("ebooks.downloads"),
  ]);

  return (
    <div lang="en" className="academy">
      <div className="container">
        <header className="ac-shelf-head">
          <div className="ac-hero-copy">
            <div className="ac-imprint">
              <i />
              {copy.eyebrow}
            </div>
            <h1>
              {copy.title} {copy.titleEmphasis}
            </h1>
            <p>{copy.intro}</p>
          </div>
          <div className="ac-hero-medal" aria-hidden>
            <svg className="ac-icon" aria-hidden viewBox="0 0 24 24">
              <path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 3h5" />
            </svg>
          </div>
        </header>

        {!downloads.enabled && <PausedNote className="mt-6 max-w-2xl">{copy.pausedSite}</PausedNote>}

        {books.length === 0 ? (
          <section className="ac-shelf-note">
            <div>
              <h2>{copy.empty.title}</h2>
              <p>{copy.empty.line}</p>
              <Link href="/products" className="ac-btn ac-secondary">
                {copy.empty.action}
              </Link>
            </div>
          </section>
        ) : (
          <ul aria-label={copy.listLabel} className="ac-grid ac-tile-grid ac-ebook-grid">
            {books.map((book) => (
              <EbookShelfCard key={book.id} ebook={book} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
