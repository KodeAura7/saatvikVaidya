import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable, EmptyRow, TBody, THead, Td, Th, Tr } from "@/components/admin/data-table";
import { courseBuilder } from "@/content/course-builder";
import { admin as copy } from "@/content/admin";
import { courseHref } from "@/lib/courses";
import { sectionTitle } from "@/lib/course-sections";
import { formatPaise } from "@/lib/format";
import { getCourse } from "@/server/admin/content";
import { intId } from "@/server/admin/form";
import { requireAdmin } from "@/server/auth/session";
import { courseAnalytics, type CountRow } from "@/server/courses/analytics";
import { readCourseSections } from "@/server/courses/builder";

export const metadata: Metadata = { title: courseBuilder.details.metaTitle };

const t = courseBuilder.details;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <dt className="text-small font-semibold text-muted">{label}</dt>
      <dd className="mt-1 text-h2 text-ink">{value}</dd>
    </div>
  );
}

/** A list of labelled bars; the widest is the biggest count. */
function Bars({ title, rows }: { title: string; rows: CountRow[] }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section aria-label={title} className="rounded-xl border border-line bg-surface p-5 shadow-card">
      <h3 className="text-h3 text-ink">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-small text-muted">{t.noData}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 break-words text-ink">{row.label}</span>
                <span className="shrink-0 font-bold text-ink">{row.count.toLocaleString("en-IN")}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-alt" aria-hidden>
                <div className="h-full rounded-full bg-brand" style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function CourseDetailsPage({ params }: PageProps<"/admin/content/courses/[id]">) {
  await requireAdmin("content");
  const id = intId.safeParse((await params).id);
  const course = id.success ? await getCourse(id.data) : null;
  if (!course) notFound();
  const [stats, sections] = await Promise.all([courseAnalytics(course.id), readCourseSections(course.id)]);
  if (!stats) notFound();

  return (
    <>
      <AdminPageHeader
        eyebrow={copy.courses.eyebrow}
        title={course.title}
        description={`${courseBuilder.basic.stateLabels[course.offerState]}${course.badge ? ` · ${course.badge}` : ""}`}
        action={
          <Link href={`/admin/content/courses/${course.id}/edit`} className={buttonClasses()}>
            <Pencil aria-hidden className="size-4.5" />
            {t.edit}
          </Link>
        }
      />
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        <Link href="/admin/content/courses" className="inline-flex min-h-11 items-center text-sm font-extrabold text-brand hover:underline">
          {t.back}
        </Link>
        <Link href={courseHref(course.key)} className="inline-flex min-h-11 items-center text-sm font-extrabold text-brand hover:underline">
          {t.viewPage}
        </Link>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label={t.enrolled} value={(stats.enrolled + stats.baseCount).toLocaleString("en-IN")} />
        <Stat label={t.paid} value={stats.enrolled.toLocaleString("en-IN")} />
        <Stat label={t.last30} value={stats.last30Days.toLocaleString("en-IN")} />
        <Stat label={t.revenue} value={formatPaise(stats.revenuePaise)} />
        <Stat label={t.rating} value={stats.rating ? `${stats.rating.average.toFixed(1)} / 5 (${stats.rating.count})` : t.noRatings} />
      </dl>

      <h2 className="mt-8 text-h2 text-ink">{t.analytics}</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <Bars title={t.byType} rows={stats.byType} />
        <Bars title={t.byState} rows={stats.byState} />
        <Bars title={t.byCity} rows={stats.byCity} />
        <Bars title={t.overTime} rows={stats.byMonth} />
      </div>

      <h2 className="mt-8 text-h2 text-ink">{t.learners}</h2>
      <p className="text-small text-muted">{t.learnersHelp}</p>
      <DataTable caption={t.learners} className="mt-3">
        <THead>
          <Th>{t.columns.name}</Th>
          <Th>{t.columns.type}</Th>
          <Th>{t.columns.place}</Th>
          <Th>{t.columns.date}</Th>
        </THead>
        <TBody>
          {stats.recent.length === 0 && <EmptyRow colSpan={4}>{t.noEnrolments}</EmptyRow>}
          {stats.recent.map((row, index) => (
            <Tr key={`${row.name}-${index}`}>
              <Td>{row.name}</Td>
              <Td label={t.columns.type}>{row.type}</Td>
              <Td label={t.columns.place}>{row.place ?? t.unknownPlace}</Td>
              <Td label={t.columns.date}>{row.at.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</Td>
            </Tr>
          ))}
        </TBody>
      </DataTable>

      <h2 className="mt-8 text-h2 text-ink">{t.sections}</h2>
      {sections.length === 0 ? (
        <p className="mt-2 text-small text-muted">{t.noSections}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {sections.map((section) => (
            <li key={section.id}>
              <Badge variant={section.active ? "brand" : "gold"}>
                {sectionTitle(section, courseBuilder.section.kinds)}
                {!section.active && ` (${courseBuilder.tabs.hiddenMark})`}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
