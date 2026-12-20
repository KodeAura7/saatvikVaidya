import { courseBuilder } from "@/content/course-builder";
import { courseFileIdOf, sectionTitle, type SectionItem } from "@/lib/course-sections";
import { cleanRichText } from "@/lib/rich-text";
import type { CourseSectionView } from "@/server/courses/builder";

const t = courseBuilder.page;

const ownFile = (src: string) => courseFileIdOf(src) !== null;
const withDownload = (src: string) => (ownFile(src) ? `${src}?download=1` : src);

function ItemView({ item }: { item: SectionItem }) {
  const name = item.label || courseBuilder.section.itemTypes[item.type];
  if (item.type === "photo") {
    // eslint-disable-next-line @next/next/no-img-element -- our own file route
    return <img src={item.src} alt={name} loading="lazy" />;
  }
  if (item.type === "video" && ownFile(item.src)) {
    return (
      <div className="ac-media">
        <video src={item.src} controls preload="metadata" aria-label={name} />
      </div>
    );
  }
  return (
    <a className="ac-a" href={item.src} target="_blank" rel="noopener noreferrer">
      {item.type === "video" ? t.watch : t.open}: {name}
    </a>
  );
}

/** The tabs staff built for a course: rich text, a picture or video, files and buttons. */
export function CourseSections({ sections }: { sections: CourseSectionView[] }) {
  return (
    <>
      {sections.map((section) => {
        const title = sectionTitle(section, courseBuilder.section.kinds);
        const headingId = `course-section-${section.id}`;
        const photos = section.items.filter((item) => item.type === "photo");
        const others = section.items.filter((item) => item.type !== "photo");
        return (
          <section key={section.id} className="ac-panel" id={headingId} aria-labelledby={`${headingId}-title`}>
            <h2 id={`${headingId}-title`}>{title}</h2>
            {section.media && section.media.src && (
              <div className="ac-media">
                {section.media.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- our own file route or a staff link
                  <img src={section.media.src} alt="" loading="lazy" />
                ) : ownFile(section.media.src) ? (
                  <video src={section.media.src} controls preload="metadata" aria-label={title} />
                ) : (
                  <a className="ac-btn ac-secondary" href={section.media.src} target="_blank" rel="noopener noreferrer">
                    {t.watch}
                  </a>
                )}
              </div>
            )}
            {section.bodyHtml && (
              // Cleaned again here, so a bad row in the database can't inject markup.
              <div className="ac-rich" dangerouslySetInnerHTML={{ __html: cleanRichText(section.bodyHtml) }} />
            )}
            {photos.length > 0 && (
              <div className="ac-photos">
                {photos.map((item) => (
                  <ItemView key={item.id} item={item} />
                ))}
              </div>
            )}
            {others.length > 0 && (
              <ul className="ac-items">
                {others.map((item) => (
                  <li key={item.id} className="ac-item">
                    <ItemView item={item} />
                  </li>
                ))}
              </ul>
            )}
            {section.buttons.length > 0 && (
              <div className="ac-tools">
                {section.buttons.map((button, index) => {
                  const item = section.items.find((candidate) => candidate.id === button.itemId);
                  if (!item) return null;
                  const download = button.action === "download";
                  return (
                    <a
                      key={index}
                      className="ac-btn ac-secondary"
                      href={download ? withDownload(item.src) : item.src}
                      {...(download && ownFile(item.src) ? { download: item.label || true } : { target: "_blank", rel: "noopener noreferrer" })}
                    >
                      {button.label}
                    </a>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
