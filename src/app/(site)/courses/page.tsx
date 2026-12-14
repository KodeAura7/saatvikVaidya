import type { Metadata } from "next";
import Link from "next/link";
import { CoursesAcademy } from "@/components/site/courses/courses-academy";
import { LiveList } from "@/components/site/courses/live-list";
import { courses as coursesCopy } from "@/content/courses";
import { portalPages } from "@/content/portal-pages";
import { doctorCoursesPath } from "@/lib/courses";
import { getLearningContent } from "@/server/content/pages";

const copy = portalPages.courses;
const text = coursesCopy.v3;

export const metadata: Metadata = { title: copy.metaTitle };

const book = <path d="M2.5 5c3.2-1.5 6.4-1.4 9.5.8 3.1-2.2 6.3-2.3 9.5-.8v14c-3.3-1.6-6.4-1.4-9.5.6-3.1-2-6.2-2.2-9.5-.6V5Zm9.5.8v13.6" />;

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg className="ac-icon" aria-hidden viewBox="0 0 24 24">
      {children}
    </svg>
  );
}

/**
 * Courses & Saatvik Live in the client's v10 Academy layout. Course tiles come
 * from CourseTeaser and sessions from LiveSession, both edited in the admin.
 * Courses with a price are bought from their own page (B1); approved doctors
 * add their own (B2).
 */
export default async function CoursesPage() {
  const { courses, live } = await getLearningContent();

  return (
    <div lang="en" className="academy">
      <div className="container">
        <header className="ac-shelf-head">
          <div className="ac-hero-copy">
            <div className="ac-imprint">
              <i />
              {text.imprint}
            </div>
            <h1>{text.title}</h1>
            <p>{text.intro}</p>
          </div>
          <div className="ac-hero-medal" aria-hidden>
            <Icon>{book}</Icon>
          </div>
        </header>

        <nav className="ac-jump" aria-label={text.jumpLabel}>
          <a className="ac-jump-home" href="#programmes">
            <Icon>{book}</Icon>
            {text.jump.courses}
          </a>
          <Link href="/account#account-courses">
            <Icon>
              <rect x="3" y="4" width="18" height="13" rx="2" />
              <path d="M8 21h8m-4-4v4" />
            </Icon>
            {text.jump.classroom}
          </Link>
          <a href="#live">
            <Icon>
              <rect x="2.5" y="5" width="19" height="14" rx="3" />
              <path d="m10 9 5 3-5 3Z" />
            </Icon>
            {text.jump.live}
          </a>
          <Link href="/ebooks">
            <Icon>
              <path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 3h5" />
            </Icon>
            {text.jump.ebooks}
          </Link>
          <Link href={doctorCoursesPath}>{text.jump.teach}</Link>
        </nav>

        {courses.length === 0 ? (
          <section className="ac-shelf-note">
            <div>
              <h2>{copy.emptyCoursesTitle}</h2>
              <p>{copy.emptyCoursesText}</p>
            </div>
          </section>
        ) : (
          <CoursesAcademy courses={courses} />
        )}

        <section className="ac-shelf-note">
          <span className="ac-note-mark">
            <Icon>{book}</Icon>
          </span>
          <div>
            <h2>{text.noteTitle}</h2>
            <p>{text.noteText}</p>
          </div>
        </section>

        <section id="live" aria-labelledby="live-title" className="ac-live">
          <h2 id="live-title">{copy.liveTitle}</h2>
          <p>{copy.liveText}</p>
          <LiveList sessions={live} />
        </section>

        <section className="ac-shelf-note" aria-labelledby="teach-title">
          <span className="ac-note-mark">
            <Icon>{book}</Icon>
          </span>
          <div>
            <h2 id="teach-title">{coursesCopy.teachCallout.title}</h2>
            <p>{coursesCopy.teachCallout.text}</p>
            <Link className="ac-btn ac-secondary" href={doctorCoursesPath}>
              {coursesCopy.teachCallout.action}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
