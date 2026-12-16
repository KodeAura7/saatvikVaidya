import Link from "next/link";
import { learning } from "@/content/learning";
import { signInPath } from "@/lib/auth-routes";
import { courseHref } from "@/lib/courses";
import { formatDate } from "@/lib/format";
import { learningTabHref, resourceTypes, type ResourceItem, type ResourceType } from "@/lib/learning";
import type { ClassroomCourse, CourseArchive, CourseFeedbackView } from "@/server/courses/learning";
import { CourseFeedbackForm } from "./course-feedback-form";

// The panels behind the /courses tabs other than Courses and Saatvik Live.
// Server components: filters are plain GET forms, so they work before any
// script loads and the address can be shared.

function PanelHead({ id, title, intro }: { id: string; title: string; intro: string }) {
  return (
    <div className="ac-panel-head">
      <h2 id={id}>{title}</h2>
      <p>{intro}</p>
    </div>
  );
}

// ─── My classroom ───────────────────────────────────────────────────────────

export function ClassroomPanel({ courses, signedIn }: { courses: ClassroomCourse[]; signedIn: boolean }) {
  const text = learning.classroom;
  return (
    <section className="ac-tab-panel" aria-labelledby="classroom-title">
      <PanelHead id="classroom-title" title={text.title} intro={text.intro} />
      {!signedIn ? (
        <div className="ac-shelf-note">
          <div>
            <h3>{text.signedOutTitle}</h3>
            <p>{text.signedOutText}</p>
            <Link className="ac-btn ac-primary" href={signInPath(learningTabHref("classroom"))}>
              {text.signIn}
            </Link>
          </div>
        </div>
      ) : courses.length === 0 ? (
        <div className="ac-shelf-note">
          <div>
            <h3>{text.emptyTitle}</h3>
            <p>{text.emptyText}</p>
            <Link className="ac-btn ac-secondary" href="/courses">
              {text.browse}
            </Link>
          </div>
        </div>
      ) : (
        <ul className="ac-class-list" aria-label={text.listLabel}>
          {courses.map((course) => (
            <li key={course.key}>
              <article className="ac-card ac-class-card" aria-labelledby={`class-${course.key}`}>
                <div className="ac-class-top">
                  <div>
                    {course.tag && <span className="ac-tile-status">{course.tag}</span>}
                    <h3 id={`class-${course.key}`}>{course.title}</h3>
                    <p className="ac-tile-meta">
                      {[course.instructor, course.duration, text.enrolledOn(formatDate(course.enrolledAt))]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <Link className="ac-btn ac-primary" href={courseHref(course.key)}>
                    {text.open}
                  </Link>
                </div>
                {course.feedback && (
                  <p className="ac-class-rating">
                    {text.yourRating(course.feedback.rating)}
                    {course.feedback.hidden && <span> · {text.hiddenNote}</span>}
                  </p>
                )}
                <details className="ac-class-feedback">
                  <summary>{course.feedback ? text.editFeedback : text.giveFeedback}</summary>
                  <CourseFeedbackForm courseId={course.id} initial={course.feedback} />
                </details>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ─── Ebooks & resources ─────────────────────────────────────────────────────

export function ResourcesPanel({
  items,
  total,
  topics,
  filter,
}: {
  items: ResourceItem[];
  total: number;
  topics: string[];
  filter: { q: string; type: ResourceType | null; topic: string | null };
}) {
  const text = learning.resources;
  const filtered = filter.q !== "" || filter.type !== null || filter.topic !== null;
  return (
    <section className="ac-tab-panel" aria-labelledby="resources-title">
      <PanelHead id="resources-title" title={text.title} intro={text.intro} />
      {/* Keyed by the filter, so the fields show the address's values after Clear or Back. */}
      <form
        key={`${filter.q}|${filter.type ?? ""}|${filter.topic ?? ""}`}
        className="ac-filter-bar ac-resource-filters"
        action="/courses"
        method="get"
        role="search"
      >
        <input type="hidden" name="tab" value="resources" />
        <label className="ac-search-field">
          <span className="sr-only">{text.searchLabel}</span>
          <input type="search" name="q" defaultValue={filter.q} maxLength={100} placeholder={text.searchPlaceholder} />
        </label>
        <label className="ac-select">
          <span>{text.typeLabel}</span>
          <select name="type" defaultValue={filter.type ?? ""}>
            <option value="">{text.allTypes}</option>
            {resourceTypes.map((type) => (
              <option key={type} value={type}>
                {text.types[type]}
              </option>
            ))}
          </select>
        </label>
        <label className="ac-select">
          <span>{text.topicLabel}</span>
          <select name="topic" defaultValue={filter.topic ?? ""}>
            <option value="">{text.allTopics}</option>
            {topics.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="ac-btn ac-primary">
          {text.search}
        </button>
        {filtered && (
          <Link className="ac-clear" href={learningTabHref("resources")}>
            {text.clear}
          </Link>
        )}
      </form>

      <div className="ac-result-line">
        <h3>{text.listLabel}</h3>
        <span className="ac-count" role="status">
          {text.count(items.length)}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="ac-search-query">{total === 0 ? text.empty : text.noMatch}</p>
      ) : (
        <ul className="ac-resource-list" aria-label={text.listLabel}>
          {items.map((item) => (
            <li key={item.key} className="ac-card ac-resource">
              <div className="ac-resource-copy">
                <span className="ac-resource-tags">
                  <span className="ac-tile-status">{text.types[item.type]}</span>
                  <span className="ac-tile-meta">{item.topic}</span>
                </span>
                <h4>{item.title}</h4>
                {item.description && <p>{item.description}</p>}
              </div>
              {item.external ? (
                <a
                  className="ac-btn ac-secondary"
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${text.action[item.type]}: ${item.title} ${text.newTab}`}
                >
                  {text.action[item.type]}
                </a>
              ) : (
                <Link
                  className="ac-btn ac-secondary"
                  href={item.href}
                  aria-label={`${text.action[item.type]}: ${item.title}`}
                >
                  {text.action[item.type]}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ─── Past batches & feedback ────────────────────────────────────────────────

function Stars({ rating }: { rating: number }) {
  return (
    <span className="ac-stars" role="img" aria-label={learning.batches.stars(rating)}>
      {"★★★★★".slice(0, rating)}
      <span className="ac-stars-off">{"★★★★★".slice(rating)}</span>
    </span>
  );
}

export function BatchesPanel({
  archives,
  feedback,
  courses,
  course,
}: {
  archives: CourseArchive[];
  feedback: CourseFeedbackView[];
  courses: { key: string; title: string }[];
  course: string | null;
}) {
  const text = learning.batches;
  return (
    <section className="ac-tab-panel" aria-labelledby="batches-title">
      <PanelHead id="batches-title" title={text.title} intro={text.intro} />
      <form key={course ?? ""} className="ac-filter-bar ac-resource-filters" action="/courses" method="get">
        <input type="hidden" name="tab" value="batches" />
        <label className="ac-select">
          <span>{text.courseLabel}</span>
          <select name="course" defaultValue={course ?? ""}>
            <option value="">{text.allCourses}</option>
            {courses.map((c) => (
              <option key={c.key} value={c.key}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="ac-btn ac-primary">
          {text.show}
        </button>
      </form>

      <div className="ac-batches-layout">
        <div>
          <h3 className="ac-sub-title">{text.batchesTitle}</h3>
          {archives.length === 0 ? (
            <p className="ac-search-query">{text.batchesEmpty}</p>
          ) : (
            <ul className="ac-archive-list">
              {archives.map((archive) => (
                <li key={archive.key} className="ac-card ac-archive-card">
                  <div className="ac-class-top">
                    <h4>{archive.title}</h4>
                    <Link className="ac-text-link" href={archive.href}>
                      {text.viewCourse}
                    </Link>
                  </div>
                  {archive.batches.map((batch) => (
                    <details key={batch.key} className="ac-batch">
                      <summary>
                        <span>{text.batch(batch.label)}</span>
                        <span className="ac-tile-meta">{text.learners(batch.learners.length)}</span>
                      </summary>
                      <ul className="ac-learners">
                        {batch.learners.map((name, i) => (
                          <li key={`${name}-${i}`}>{name}</li>
                        ))}
                      </ul>
                    </details>
                  ))}
                  {archive.earlierLearners > 0 && (
                    <p className="ac-tile-meta">{text.earlier(archive.earlierLearners)}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="ac-sub-title">{text.feedbackTitle}</h3>
          {feedback.length === 0 ? (
            <p className="ac-search-query">{text.feedbackEmpty}</p>
          ) : (
            <ul className="ac-feedback-list">
              {feedback.map((item) => (
                <li key={item.id} className="ac-card ac-feedback-card">
                  <Stars rating={item.rating} />
                  <blockquote>{item.comment}</blockquote>
                  <p className="ac-tile-meta">
                    <strong>{item.learner}</strong> {text.on(item.courseTitle)} · {formatDate(item.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
