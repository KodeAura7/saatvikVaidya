import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseSections } from "@/components/site/courses/course-sections";
import { badgeTone, courseBuilder } from "@/content/course-builder";
import { CourseEnrol } from "@/components/site/courses/course-enrol";
import { courses as copy } from "@/content/courses";
import { signInPath } from "@/lib/auth-routes";
import { courseHref, splitLinks } from "@/lib/courses";
import { formatPaise } from "@/lib/format";
import { telHref } from "@/lib/phone";
import { effectiveRole, getSession } from "@/server/auth/session";
import { courseInCart } from "@/server/cart/cart";
import { currentCartOwner } from "@/server/cart/request";
import { getSetting } from "@/server/content/settings";
import { readCoursePage } from "@/server/courses/courses";

const text = copy.page;
const keyPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function load(key: string) {
  if (key.length > 64 || !keyPattern.test(key)) return null;
  const session = await getSession();
  const viewer = session ? { id: session.user.id, role: effectiveRole(session, "content") } : null;
  return { course: await readCoursePage(key, viewer), signedIn: session !== null };
}

export async function generateMetadata({ params }: PageProps<"/courses/[key]">): Promise<Metadata> {
  const loaded = await load((await params).key);
  return loaded?.course ? { title: loaded.course.title, description: loaded.course.body } : {};
}

/**
 * One course (B1): what it covers, its price and "Enrol". Enrolled buyers,
 * the doctor who made it and staff also see how to join.
 */
export default async function CoursePage({ params }: PageProps<"/courses/[key]">) {
  const loaded = await load((await params).key);
  const course = loaded?.course;
  if (!course) notFound();
  const [inCart, sitePhone, sections] = await Promise.all([
    course.forSale && !course.enrolled && !course.awaitingPaymentOrderId ? courseInCart(await currentCartOwner(), course.id) : false,
    getSetting("contact.phone"),
    getSetting("courses.sections"),
  ]);
  const phone = course.contactNumber ?? sitePhone;
  const stateNote =
    course.offerState === "COMING_SOON"
      ? { title: courseBuilder.page.comingSoon, text: courseBuilder.page.comingSoonText }
      : course.offerState === "CLOSED"
        ? { title: courseBuilder.page.closed, text: courseBuilder.page.closedText }
        : course.offerState === "ARCHIVE"
          ? { title: courseBuilder.page.archived, text: courseBuilder.page.archivedText }
          : null;
  const exploreItems = course.explore
    ? course.explore.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    : [...sections.explore.items];
  const facts = [
    course.format,
    course.duration ? { label: text.duration, value: course.duration } : null,
    { label: text.fee, value: course.pricePaise !== null ? formatPaise(course.pricePaise) : text.feeFree },
    { label: text.enrolledCount, value: course.enrolledCount.toLocaleString("en-IN") },
    { label: text.publishedBy, value: course.publisher ?? course.instructor ?? text.defaultPublisher },
    { label: text.certification, value: course.certification ?? text.defaultCertification },
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  const mainSections = course.sections.filter((section) => !section.inSidebar);
  const sideSections = course.sections.filter((section) => section.inSidebar);

  const sym = (id: string, d: string) => (
    <span className="sv-side-icon ac-action-mark" data-side-tone={id} aria-hidden>
      <svg className="ac-icon" aria-hidden viewBox="0 0 24 24">
        <path d={d} />
      </svg>
    </span>
  );
  const bookPath =
    "M2.5 5c3.2-1.5 6.4-1.4 9.5.8 3.1-2.2 6.3-2.3 9.5-.8v14c-3.3-1.6-6.4-1.4-9.5.6-3.1-2-6.2-2.2-9.5-.6V5Zm9.5.8v13.6";
  const facts2 = facts.map((f) => (typeof f === "string" ? { label: "", value: f } : f));

  return (
    <div lang="en" className="academy ac-is-detail">
      <div className="container">
        <div className="ac-tools">
          <Link className="ac-back" href="/courses">
            {text.back}
          </Link>
        </div>

        <div className="ac-detail" data-course={course.key}>
          <div className="ac-main">
            <header className="ac-head">
              <div className="ac-eyebrow">
                {course.tag}
                {course.badge && <span className="ac-badge" data-tone={badgeTone(course.badge)} style={{ position: "static", marginInlineStart: "0.6rem" }}>{course.badge}</span>}
              </div>
              <h1>{course.title}</h1>
              {course.instructor && <span className="ac-pill">{text.by(course.instructor)}</span>}
              {course.body && <p className="ac-lead">{course.body}</p>}
              {course.pageImage && (
                // eslint-disable-next-line @next/next/no-img-element -- our own file route
                <img className="ac-page-img" src={course.pageImage} alt="" />
              )}
            </header>
            {course.preview && (
              <section className="ac-panel">
                <p>{text.previewNote}</p>
              </section>
            )}

            <section className="ac-panel" aria-labelledby="course-facts">
              <h2 id="course-facts">{text.facts}</h2>
              <dl aria-label={text.facts} className="ac-facts">
                {facts2.map((fact) => (
                  <div key={fact.label || fact.value}>
                    {fact.label && <dt>{fact.label}</dt>}
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {course.details && (
              <section aria-labelledby="course-about" className="ac-panel">
                <h2 id="course-about">{text.about}</h2>
                <p style={{ whiteSpace: "pre-line" }}>{course.details}</p>
              </section>
            )}

            {course.sections.length > 0 ? (
              <CourseSections sections={mainSections} />
            ) : (
              <>
            <section className="ac-panel" aria-labelledby="course-audience">
              <h2 id="course-audience">{sections.audience.title}</h2>
              <p>{course.audience ?? sections.audience.text}</p>
            </section>

            <section className="ac-panel" aria-labelledby="course-explore">
              <h2 id="course-explore">{sections.explore.title}</h2>
              <ol>
                {exploreItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            </section>

            <section className="ac-panel" aria-labelledby="course-takeaway">
              <h2 id="course-takeaway">{sections.takeaway.title}</h2>
              <p>{course.takeaway ?? sections.takeaway.text}</p>
            </section>

            <section className="ac-panel" aria-labelledby="course-status">
              <h2 id="course-status">{sections.status.title}</h2>
              <p>{course.programmeStatus ?? sections.status.text}</p>
            </section>

            {course.videoUrl && (
              <section className="ac-panel" id="course-video" aria-labelledby="course-video-title">
                <h2 id="course-video-title">{sections.watch.title}</h2>
                <p>{course.overviewNote ?? sections.watch.note}</p>
                <div className="ac-tools">
                  <a className="ac-btn ac-secondary" href={course.videoUrl} target="_blank" rel="noopener noreferrer">
                    {text.video}
                  </a>
                </div>
              </section>
            )}

            {course.documentUrl && (
              <section className="ac-panel" id="course-documents" aria-labelledby="course-documents-title">
                <h2 id="course-documents-title">{sections.documents.title}</h2>
                <p>{course.documentsNote ?? sections.documents.note}</p>
                <div className="ac-tools">
                  <a className="ac-btn ac-secondary" href={course.documentUrl} target="_blank" rel="noopener noreferrer">
                    {course.documentLabel ?? sections.documents.button}
                  </a>
                </div>
              </section>
            )}

              </>
            )}

            {course.canSeeAccess && (
              <section className="ac-panel" aria-labelledby="course-access">
                {course.enrolled ? (
                  <>
                    <span className="ac-pill">{text.enrolledTitle}</span>
                    <p>{text.enrolledText}</p>
                  </>
                ) : (
                  <p>{text.authorAccessNote}</p>
                )}
                <h2 id="course-access">{text.accessTitle}</h2>
                <p style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                  {course.accessDetails
                    ? splitLinks(course.accessDetails).map((part, index) =>
                        part.href ? (
                          <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">
                            {part.text}
                          </a>
                        ) : (
                          part.text
                        ),
                      )
                    : text.accessEmpty}
                </p>
              </section>
            )}
          </div>

          {(!course.enrolled || sideSections.length > 0) && (
            <aside className="ac-side" aria-label={text.price}>
              {sideSections.length > 0 && (
                <div className="ac-side-sections">
                  <CourseSections sections={sideSections} side />
                </div>
              )}
              {!course.enrolled && <div className="ac-side-inner">
                {stateNote ? (
                  <>
                    <div className="ac-eyebrow">{stateNote.title}</div>
                    <h2>{stateNote.title}</h2>
                    <p>{stateNote.text}</p>
                    <div className="ac-action-stack">
                      <a className="ac-btn ac-primary" href={telHref(phone)}>
                        {sym("clinical", bookPath)}
                        <span className="sv-side-label">{courseBuilder.page.call(phone)}</span>
                      </a>
                    </div>
                  </>
                ) : course.forSale && course.pricePaise !== null ? (
                  <>
                    <div className="ac-eyebrow">{text.price}</div>
                    <h2>{formatPaise(course.pricePaise)}</h2>
                    <p>{text.priceNote}</p>
                    {course.preview ? null : course.awaitingPaymentOrderId ? (
                      <div className="ac-action-stack">
                        <p>
                          <b>{text.awaitingTitle}</b> {text.awaitingText}
                        </p>
                        <Link className="ac-btn ac-primary" href={`/checkout/pay/${course.awaitingPaymentOrderId}`}>
                          {sym("clinical", bookPath)}
                          <span className="sv-side-label">{text.awaitingPay}</span>
                        </Link>
                      </div>
                    ) : loaded.signedIn ? (
                      <CourseEnrol courseId={course.id} title={course.title} inCart={inCart} />
                    ) : (
                      <div className="ac-action-stack">
                        <Link className="ac-btn ac-primary" href={signInPath(courseHref(course.key))}>
                          {sym("clinical", bookPath)}
                          <span className="sv-side-label">{text.signInToEnrol}</span>
                        </Link>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="ac-eyebrow">{text.notForSaleTitle}</div>
                    <h2>{text.notForSaleTitle}</h2>
                    <p>{text.notForSaleText}</p>
                    <div className="ac-action-stack">
                      <a className="ac-btn ac-primary" href={telHref(phone)}>
                        {sym("clinical", bookPath)}
                        <span className="sv-side-label">{text.call(phone)}</span>
                      </a>
                    </div>
                  </>
                )}
              </div>}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
