import type { Metadata } from "next";
import Link from "next/link";
import { CoursesAcademy } from "@/components/site/courses/courses-academy";
import { BatchesPanel, ClassroomPanel, ResourcesPanel } from "@/components/site/courses/learning-panels";
import { LiveList } from "@/components/site/courses/live-list";
import { courses as coursesCopy } from "@/content/courses";
import { learning } from "@/content/learning";
import { portalPages } from "@/content/portal-pages";
import { doctorCoursesPath } from "@/lib/courses";
import {
  filterResources,
  learningTabHref,
  parseLearningQuery,
  resourceTopics,
  type LearningQuery,
  type LearningTab,
} from "@/lib/learning";
import { effectiveRole, getSession } from "@/server/auth/session";
import { getLearningContent } from "@/server/content/pages";
import {
  listClassroom,
  listCourseFeedback,
  listLearningResources,
  listListedCourseNames,
  listPastBatches,
  showCreateCourse,
} from "@/server/courses/learning";

const copy = portalPages.courses;
const text = coursesCopy.v3;
const tabs = learning.tabs;

export const metadata: Metadata = { title: copy.metaTitle };

const book = <path d="M2.5 5c3.2-1.5 6.4-1.4 9.5.8 3.1-2.2 6.3-2.3 9.5-.8v14c-3.3-1.6-6.4-1.4-9.5.6-3.1-2-6.2-2.2-9.5-.6V5Zm9.5.8v13.6" />;

const tabIcons: Record<LearningTab, React.ReactNode> = {
  courses: book,
  classroom: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8m-4-4v4" />
    </>
  ),
  live: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="3" />
      <path d="m10 9 5 3-5 3Z" />
    </>
  ),
  resources: <path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 3h5" />,
  batches: <path d="M4 5h16v11H9l-5 4V5Zm4 4h8m-8 3h5" />,
};

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg className="ac-icon" aria-hidden viewBox="0 0 24 24">
      {children}
    </svg>
  );
}

/**
 * Courses in the client's v10 Academy layout, with five tabs (`?tab=`):
 * Courses, My classroom (the member's enrolments), Saatvik Live, Ebooks &
 * resources (admin links and ebooks, with search and filters) and Past
 * batches & feedback. Doctors create courses from the button in the banner.
 */
export default async function CoursesPage({ searchParams }: PageProps<"/courses">) {
  const query = parseLearningQuery(await searchParams);
  const session = await getSession();
  const user = session ? { id: session.user.id, role: session.user.role } : null;
  const canCreate = await showCreateCourse(user);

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
          {canCreate ? (
            <Link className="ac-btn" href={doctorCoursesPath}>
              <Icon>
                <path d="M12 5v14M5 12h14" />
              </Icon>
              {learning.createCourse}
            </Link>
          ) : (
            <div className="ac-hero-medal" aria-hidden>
              <Icon>{book}</Icon>
            </div>
          )}
        </header>

        <nav className="ac-jump" aria-label={tabs.label}>
          {(Object.keys(tabIcons) as LearningTab[]).map((tab) => (
            <Link
              key={tab}
              href={learningTabHref(tab)}
              className={query.tab === tab ? "ac-jump-home" : undefined}
              aria-current={query.tab === tab ? "page" : undefined}
            >
              <Icon>{tabIcons[tab]}</Icon>
              {tabs[tab]}
            </Link>
          ))}
        </nav>

        <TabPanel query={query} session={session} />
      </div>
    </div>
  );
}

async function TabPanel({
  query,
  session,
}: {
  query: LearningQuery;
  session: Awaited<ReturnType<typeof getSession>>;
}) {
  switch (query.tab) {
    case "classroom": {
      const courses = session ? await listClassroom(session.user.id) : [];
      return <ClassroomPanel courses={courses} signedIn={session !== null} />;
    }
    case "live": {
      const { live } = await getLearningContent();
      return (
        <section id="live" aria-labelledby="live-title" className="ac-live ac-tab-panel">
          <h2 id="live-title">{copy.liveTitle}</h2>
          <p>{copy.liveText}</p>
          <LiveList sessions={live} />
        </section>
      );
    }
    case "resources": {
      const viewer = session ? { id: session.user.id, role: effectiveRole(session, "catalogue") } : null;
      const all = await listLearningResources(viewer);
      const filter = { q: query.q, type: query.type, topic: query.topic };
      return (
        <ResourcesPanel
          items={filterResources(all, filter)}
          total={all.length}
          topics={resourceTopics(all)}
          filter={filter}
        />
      );
    }
    case "batches": {
      const [archives, feedback, courses] = await Promise.all([
        listPastBatches(query.course),
        listCourseFeedback(query.course),
        listListedCourseNames(),
      ]);
      return <BatchesPanel archives={archives} feedback={feedback} courses={courses} course={query.course} />;
    }
    default: {
      const { courses } = await getLearningContent();
      return (
        <>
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
        </>
      );
    }
  }
}
