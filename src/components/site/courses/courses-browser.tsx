"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Leaf,
  Salad,
  Sprout,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { courseCategoryKeys, courseHref, type CourseCategoryKey } from "@/lib/courses";
import { courses as coursesCopy } from "@/content/courses";
import { portalPages } from "@/content/portal-pages";
import type { CourseCardItem } from "@/server/content/pages";
import { pillClasses, portalCardClasses } from "../portal/page-hero";

const copy = portalPages.courses;

/** Course cover colours, in turn (`.course-card:nth-child(n) .course-cover`). */
const categoryIcons = {
  kidney: Activity,
  digestive: Salad,
  womens: Sprout,
  general: Leaf,
} as const satisfies Record<CourseCategoryKey, unknown>;

const covers = ["bg-pack-green", "bg-pack-saffron", "bg-pack-blue"] as const;

function sentenceCase(text: string): string {
  const lower = text.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Course cards with level chips built from the courses' own tags. A course
 * sold online (B1) shows its price and opens its course page; the others
 * open the details with a call to enrol.
 */
export function CoursesBrowser({ courses }: { courses: CourseCardItem[] }) {
  const topics = useMemo(
    () => [...new Set(courses.map((c) => c.tag))],
    [courses],
  );
  const [topic, setTopic] = useState<string | null>(null);
  const [category, setCategory] = useState<CourseCategoryKey | null>(null);
  const inCategory = category
    ? courses.filter((c) => c.category === category)
    : courses;
  const shown = topic ? inCategory.filter((c) => c.tag === topic) : inCategory;
  const cat = coursesCopy.categories;
  const [showAll, setShowAll] = useState(false);
  const rowRef = useRef<HTMLUListElement>(null);

  function scrollRow(dir: 1 | -1) {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * 300, behavior: "smooth" });
  }

  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<GraduationCap aria-hidden />}
        title={copy.emptyCoursesTitle}
        description={copy.emptyCoursesText}
      />
    );
  }

  return (
    <>
      <section aria-labelledby="course-topics" className="mb-6">
        <h2 id="course-topics" className="mb-3 text-h4 text-ink">
          {cat.title}
        </h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {courseCategoryKeys.map((key) => {
            const Icon = categoryIcons[key];
            const item = cat.items[key];
            const active = category === key;
            const count = courses.filter((c) => c.category === key).length;
            return (
              <li key={key}>
                <button
                  type="button"
                  aria-pressed={active}
                  aria-label={cat.open(item.label)}
                  onClick={() => {
                    setCategory(active ? null : key);
                    setTopic(null);
                    setShowAll(false);
                  }}
                  className={cn(
                    "flex h-full w-full cursor-pointer flex-col items-start gap-2 rounded-lg border bg-surface p-4 text-left shadow-card transition hover:shadow-raised",
                    active ? "border-brand bg-brand-soft" : "border-line",
                  )}
                >
                  <span
                    aria-hidden
                    className="grid size-11 shrink-0 place-items-center rounded-md bg-brand-soft text-brand"
                  >
                    <Icon className="size-6" />
                  </span>
                  <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[12px] font-extrabold text-gold-ink">
                    {cat.count(count)}
                  </span>
                  <span className="block font-heading text-base leading-tight font-extrabold text-ink">
                    {item.label}
                  </span>
                  <span className="block text-small text-muted">{item.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {category && (
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="font-heading font-extrabold text-ink">
              {cat.coursesIn(cat.items[category].label)}
            </p>
            <button
              type="button"
              onClick={() => setCategory(null)}
              className="cursor-pointer px-1 text-small font-extrabold text-brand underline underline-offset-4"
            >
              {cat.clear}
            </button>
          </div>
        )}
      </section>

      {topics.length > 1 && (
        <div
          role="group"
          aria-label={copy.topicsLabel}
          className="scrollbar-none -mr-3.25 mb-5.5 flex gap-1.75 overflow-x-auto pr-3.25 sm:mr-0 sm:pr-0"
        >
          <button
            type="button"
            aria-pressed={topic === null}
            onClick={() => setTopic(null)}
            className={pillClasses(topic === null, "rounded-[11px]")}
          >
            {copy.allTopics}
          </button>
          {topics.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={topic === t}
              onClick={() => setTopic(t)}
              className={pillClasses(
                topic === t,
                cn("rounded-[11px]", topic !== t && "text-ink"),
              )}
            >
              {sentenceCase(t)}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="text-sm text-muted">{category ? cat.none : copy.emptyTopicText}</p>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-end gap-2">
            {!showAll && (
              <>
                <button
                  type="button"
                  aria-label={copy.scrollPrev}
                  onClick={() => scrollRow(-1)}
                  className="grid size-10 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink transition hover:bg-brand-soft"
                >
                  <ChevronLeft aria-hidden className="size-5" />
                </button>
                <button
                  type="button"
                  aria-label={copy.scrollNext}
                  onClick={() => scrollRow(1)}
                  className="grid size-10 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink transition hover:bg-brand-soft"
                >
                  <ChevronRight aria-hidden className="size-5" />
                </button>
              </>
            )}
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
              className="cursor-pointer px-1 text-small font-extrabold text-brand underline underline-offset-4"
            >
              {showAll ? copy.showLess : copy.viewAll}
            </button>
          </div>
          <ul
            ref={rowRef}
            className={cn(
              showAll
                ? "grid gap-3.75 sm:grid-cols-2 lg:grid-cols-3"
                : "scrollbar-none -mr-3.25 flex snap-x snap-mandatory gap-3.75 overflow-x-auto pr-3.25 pb-1 sm:mr-0 sm:pr-0",
            )}
          >
            {shown.map((course, i) => (
              <li
                key={course.key}
                className={cn(!showAll && "w-[275px] shrink-0 snap-start")}
              >
                <CourseCard
                  course={course}
                  cover={covers[i % covers.length]}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function CourseCard({
  course,
  cover,
}: {
  course: CourseCardItem;
  cover: (typeof covers)[number];
}) {
  const detail = [course.duration, course.instructor].filter(Boolean).join(" · ");

  return (
    <Link
      href={courseHref(course.key)}
      className={cn(
        portalCardClasses,
        "flex h-full flex-col overflow-hidden transition hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:hover:-translate-y-0.75",
      )}
    >
      <div
        className={cn(
          "relative flex h-28 flex-col justify-between overflow-hidden p-4 text-white",
          cover,
        )}
      >
        <span
          aria-hidden
          className="absolute top-3 -right-12 size-32 rounded-full border-[20px] border-white/8"
        />
        <span className="relative flex flex-wrap items-center gap-2 text-[11px] font-extrabold tracking-[0.1em] text-gold-light uppercase">
          {course.badge && (
            <span className="rounded-full bg-white px-2 py-0.5 text-brand-dark">{course.badge}</span>
          )}
          {course.meta.value}
        </span>
        <span
          aria-hidden
          className="relative max-w-[220px] font-heading text-lg leading-[1.1] font-extrabold tracking-[-0.02em]"
        >
          {course.title}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <p className="text-[11px] font-extrabold tracking-[0.1em] text-orange-ink uppercase">
          {course.tag}
        </p>
        <h3 className="text-base leading-snug font-extrabold text-ink">{course.title}</h3>
        {detail && <p className="text-small text-muted">{detail}</p>}
        {course.pricePaise !== null && (
          <p className="mt-auto pt-1 text-lg font-extrabold text-ink">
            {coursesCopy.card.price(course.pricePaise)}
          </p>
        )}
      </div>
    </Link>
  );
}
