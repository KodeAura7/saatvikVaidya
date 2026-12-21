"use client";

import { useState } from "react";
import Link from "next/link";
import { courseCategoryKeys, courseHref, type CourseCategoryKey } from "@/lib/courses";
import { courses as copy } from "@/content/courses";
import { badgeTone } from "@/content/course-builder";
import type { CourseCardItem } from "@/server/content/pages";

const text = copy.v3;

const tones = {
  kidney: "renal",
  digestive: "nutrition",
  womens: "therapy",
  general: "clinical",
} as const satisfies Record<CourseCategoryKey, string>;

const artBg = {
  kidney: "#e3eef0",
  digestive: "#eceecf",
  womens: "#efe5ef",
  general: "#e4efe3",
} as const satisfies Record<CourseCategoryKey, string>;

/** v10 side-rail and tile icons (24 px grid). */
const icons: Record<string, React.ReactNode> = {
  all: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.8" />
      <rect x="14" y="3" width="7" height="7" rx="1.8" />
      <rect x="3" y="14" width="7" height="7" rx="1.8" />
      <rect x="14" y="14" width="7" height="7" rx="1.8" />
    </>
  ),
  clinical: (
    <>
      <path d="M4 3v4a5 5 0 0 0 10 0V3m-12 0h4m6 0h4m-7 9v3a5 5 0 0 0 10 0v-3" />
      <circle cx="19" cy="9" r="2.6" />
    </>
  ),
  renal: (
    <path d="M7.8 3.5C1.9 3.2 1.4 14.8 6 16.6c2.4 1 4.5-.9 3.5-3.1-.6-1.3-2.6-1.5-2-3.2.5-1.7 3.4-2.2 3.1-4.5-.1-1.3-1.2-2.3-2.8-2.3Zm8.4 0c5.9-.3 6.4 11.3 1.8 13.1-2.4 1-4.5-.9-3.5-3.1.6-1.3 2.6-1.5 2-3.2-.5-1.7-3.4-2.2-3.1-4.5.1-1.3 1.2-2.3 2.8-2.3ZM8 10.4c2.8.8 3 4.1 3 9.7m5-9.7c-2.8.8-3 4.1-3 9.7" />
  ),
  therapy: (
    <path d="M3 12h18c-.5 5-4.2 8-9 8s-8.5-3-9-8Zm4 9h10m-4-9 5-7a1.8 1.8 0 0 1 3 2l-5 5M7 8c.1-1-1.1-1.6-1-2.8.1-.8.5-1.5 1.1-2.2" />
  ),
  nutrition: (
    <path d="M20.5 3.5c-.7 5.5 1 11.4-4.3 14.6-4.7 2.8-10.7.5-10.8-4.9C5.2 7.6 10.9 6 14.9 5.6c2.1-.2 4.3-.8 5.6-2.1ZM3 21c2-4.3 6.4-8.5 12-11" />
  ),
};

const book = <path d="M2.5 5c3.2-1.5 6.4-1.4 9.5.8 3.1-2.2 6.3-2.3 9.5-.8v14c-3.3-1.6-6.4-1.4-9.5.6-3.1-2-6.2-2.2-9.5-.6V5Zm9.5.8v13.6" />;

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg className="ac-icon" aria-hidden viewBox="0 0 24 24">
      {children}
    </svg>
  );
}

/**
 * A course's status comes from its tile label (the "tag" the admin sets):
 * "Archive" or "Past batch" is a past batch, "Proposed" a proposed course.
 */
const pastTag = /archive|past/i;
const proposedTag = /propos/i;

/** Course library in the v10 Academy layout: topic rail, filter bar, tiles. */
export function CoursesAcademy({ courses }: { courses: CourseCardItem[] }) {
  const [topic, setTopic] = useState<CourseCategoryKey | null>(null);
  const [price, setPrice] = useState<"all" | "past" | "proposed">("all");
  const [resource, setResource] = useState<"all" | "prospectus" | "video">("all");
  const [sort, setSort] = useState<"all" | "az" | "priceUp" | "priceDown">("all");

  const inTopic = (c: CourseCardItem) => !topic || c.category === topic;
  let shown = courses
    .filter(inTopic)
    .filter((c) =>
      price === "all" ? true : price === "past" ? pastTag.test(c.tag) : proposedTag.test(c.tag),
    )
    .filter((c) =>
      resource === "all" ? true : resource === "video" ? c.hasVideo : c.hasProspectus,
    );
  if (sort === "az") shown = [...shown].sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "priceUp")
    shown = [...shown].sort((a, b) => (a.pricePaise ?? 0) - (b.pricePaise ?? 0));
  if (sort === "priceDown")
    shown = [...shown].sort((a, b) => (b.pricePaise ?? 0) - (a.pricePaise ?? 0));
  const filtered = price !== "all" || sort !== "all" || resource !== "all";
  const cat = copy.categories.items;

  return (
    <section className="ac-shop" id="programmes" aria-label="Course catalogue">
      <aside className="ac-topic-rail" aria-labelledby="ac-topic-title">
        <h2 id="ac-topic-title">{text.topicsTitle}</h2>
        <div className="ac-topics">
          <button
            type="button"
            className="sv-side-item"
            aria-pressed={topic === null}
            onClick={() => setTopic(null)}
          >
            <span className="sv-side-icon" data-side-tone="all" aria-hidden>
              <Icon>{icons.all}</Icon>
            </span>
            <span className="sv-side-label">{text.allCourses}</span>
            <small className="sv-side-count">{courses.length}</small>
          </button>
          {courseCategoryKeys.map((key) => (
            <button
              key={key}
              type="button"
              className="sv-side-item"
              aria-pressed={topic === key}
              aria-label={copy.categories.open(cat[key].label)}
              onClick={() => setTopic(topic === key ? null : key)}
            >
              <span className="sv-side-icon" data-side-tone={tones[key]} aria-hidden>
                <Icon>{icons[tones[key]]}</Icon>
              </span>
              <span className="sv-side-label">{cat[key].label}</span>
              <small className="sv-side-count">
                {courses.filter((c) => c.category === key).length}
              </small>
            </button>
          ))}
        </div>
      </aside>

      <div className="ac-browse">
        <div className="ac-filter-bar" role="group" aria-label={text.filterLabel}>
          <label className="ac-filter">
            <Icon>
              <path d="M6 4h12v3l-4.5 5v7l-3 1.5V12L6 7Z" />
            </Icon>
            <span className="ac-filter-value" aria-hidden>
              {text.filters.status.label}
            </span>
            <select
              aria-label={text.filters.status.label}
              value={price}
              onChange={(e) => setPrice(e.target.value as typeof price)}
            >
              <option value="all">{text.filters.status.all}</option>
              <option value="past">{text.filters.status.past}</option>
              <option value="proposed">{text.filters.status.proposed}</option>
            </select>
          </label>
          <label className="ac-filter">
            <Icon>{icons.all}</Icon>
            <span className="ac-filter-value" aria-hidden>
              {text.filters.type.label}
            </span>
            <select
              aria-label={text.filters.type.label}
              value={topic ?? "all"}
              onChange={(e) => setTopic(e.target.value === "all" ? null : (e.target.value as CourseCategoryKey))}
            >
              <option value="all">{text.filters.type.all}</option>
              {courseCategoryKeys.map((key) => (
                <option key={key} value={key}>
                  {cat[key].label}
                </option>
              ))}
            </select>
          </label>
          <label className="ac-filter">
            <Icon>
              <path d="M4 7h16M7 12h10m-7 5h4" />
            </Icon>
            <span className="ac-filter-value" aria-hidden>
              {text.filters.sort.label}
            </span>
            <select
              aria-label={text.filters.sort.label}
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
            >
              <option value="all">{text.filters.sort.all}</option>
              <option value="az">{text.filters.sort.az}</option>
              <option value="priceUp">{text.filters.sort.priceUp}</option>
              <option value="priceDown">{text.filters.sort.priceDown}</option>
            </select>
          </label>
          <label className="ac-filter">
            <Icon>
              <path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 3h5" />
            </Icon>
            <span className="ac-filter-value" aria-hidden>
              {text.filters.resource.label}
            </span>
            <select
              aria-label={text.filters.resource.label}
              value={resource}
              onChange={(e) => setResource(e.target.value as typeof resource)}
            >
              <option value="all">{text.filters.resource.all}</option>
              <option value="prospectus">{text.filters.resource.prospectus}</option>
              <option value="video">{text.filters.resource.video}</option>
            </select>
          </label>
          <button
            type="button"
            className="ac-clear"
            hidden={!filtered}
            onClick={() => {
              setPrice("all");
              setSort("all");
              setResource("all");
            }}
          >
            {text.clearFilters}
          </button>
        </div>

        <div className="ac-result-line">
          <h2>{topic ? copy.categories.coursesIn(cat[topic].label) : text.library}</h2>
          <span className="ac-count" role="status" aria-live="polite" aria-atomic>
            {text.count(shown.length)}
          </span>
        </div>

        {shown.length === 0 ? (
          <p className="ac-search-query">{topic ? copy.categories.none : text.noMatch}</p>
        ) : (
          <div className="ac-grid ac-tile-grid">
            {shown.map((course) => {
              const key = (courseCategoryKeys as readonly string[]).includes(course.category ?? "")
                ? (course.category as CourseCategoryKey)
                : "general";
              const meta = [course.duration, course.instructor].filter(Boolean).join(" · ");
              return (
                <article key={course.key} className="ac-card ac-tile">
                  <Link className="ac-tile-link" href={courseHref(course.key)}>
                    {course.badge && (
                      <span className="ac-badge" data-tone={badgeTone(course.badge)}>
                        {course.badge}
                      </span>
                    )}
                    <div
                      className="ac-art"
                      aria-hidden
                      style={{ ["--ac-art-bg" as string]: artBg[key] }}
                    >
                      {course.imageSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element -- our own file route
                        <img className="ac-tile-img" src={course.imageSrc} alt="" loading="lazy" />
                      ) : (
                        <svg
                          className="ac-drawing"
                          viewBox="0 0 24 24"
                          style={{ stroke: "#2c5a43", strokeWidth: 0.5, width: "42%", height: "70%" }}
                        >
                          {icons[tones[key]]}
                        </svg>
                      )}
                    </div>
                    <div className="ac-tile-copy">
                      <span className="ac-tile-status">{course.tag}</span>
                      <h3>{course.title}</h3>
                      {meta && <span className="ac-tile-meta">{meta}</span>}
                      <div className="ac-tile-bottom">
                        <span>
                          {course.pricePaise !== null
                            ? copy.card.price(course.pricePaise)
                            : text.viewCourse}
                        </span>
                        <Icon>{book}</Icon>
                      </div>
                    </div>
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
