import Image from "next/image";
import Link from "next/link";
import { homeV3 } from "@/content/home";
import { V10Icon, type V10IconId } from "./v10-icons";

const cardIcons: Record<string, V10IconId> = {
  talk: "talk",
  courses: "book",
  launch: "leaf",
  brands: "bag",
  partner: "shield",
  feedback: "heart",
};

const deskIcons: Record<string, V10IconId> = {
  coins: "coins",
  patient: "patient",
  tool: "clinic",
  quiz: "star",
  orders: "truck",
};

/** "What brings you here?": six topic cards (v10 `.sx-directory`). */
export function HomeTiles() {
  const text = homeV3.tiles;
  return (
    <section className="sx-directory">
      <div className="sx-section-heading">
        <div>
          <span className="sx-eyebrow">{text.eyebrow}</span>
          <h2>{text.title}</h2>
        </div>
      </div>
      <div className="sx-card-grid">
        {text.items.map((item) => (
          <Link
            key={item.key}
            className={`sx-cat sx-topic-${item.topic}`}
            href={item.href}
          >
            <span className="sx-cat-icon">
              <V10Icon id={cardIcons[item.key]} />
            </span>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** "Your practice desk": the block of five tool links (v10 `.sx-practice-block`). */
export function HomeDesk() {
  const text = homeV3.desk;
  return (
    <section className="sx-practice-block">
      <div>
        <span className="sx-eyebrow">{text.eyebrow}</span>
        <h2>{text.title}</h2>
        <p>{text.body}</p>
      </div>
      <nav aria-label={text.navLabel}>
        {text.items.map((item) =>
          "href" in item ? (
            <Link key={item.key} href={item.href}>
              <V10Icon id={deskIcons[item.key]} />
              <b>{item.label}</b>
            </Link>
          ) : (
            <a key={item.key} aria-disabled="true">
              <V10Icon id={deskIcons[item.key]} />
              <b>{item.label}</b>
              <span className="sx-soon">{text.soon}</span>
            </a>
          ),
        )}
      </nav>
    </section>
  );
}

/** The Live and League notes, then the brand story (v10 `.sx-note-grid`, `.sx-story`). */
export function HomeFeatureCards() {
  const { live, league, story } = homeV3;
  return (
    <>
      <section className="sx-note-grid">
        {[live, league].map((note) => (
          <article key={note.title}>
            <span className="sx-eyebrow">{note.eyebrow}</span>
            <h2>{note.title}</h2>
            <p>{note.body}</p>
            <Link className="sx-inline" href={note.href}>
              {note.cta}
            </Link>
          </article>
        ))}
      </section>
      <section className="sx-story">
        <Link
          className="sx-story-paper"
          href={story.href}
          aria-label={story.photoLabel}
        >
          <Image
            src="/media/home/brand-story.webp"
            alt={story.photoAlt}
            width={1254}
            height={1254}
            sizes="210px"
            loading="lazy"
          />
        </Link>
        <div>
          <span className="sx-eyebrow">{story.eyebrow}</span>
          <h2>{story.title}</h2>
          <p>{story.body}</p>
          <Link className="sx-inline" href={story.href}>
            {story.cta}
          </Link>
        </div>
      </section>
    </>
  );
}
