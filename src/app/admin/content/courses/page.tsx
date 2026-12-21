import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus, Upload } from "lucide-react";
import { CourseActiveToggle } from "@/components/admin/course-active-toggle";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import {
  DataTable,
  EmptyRow,
  TBody,
  THead,
  Td,
  Th,
  Tr,
} from "@/components/admin/data-table";
import { Notice, parseNotice } from "@/components/admin/notice";
import { AdminPageHeader } from "@/components/admin/page-header";
import { RowActions } from "@/components/admin/row-actions";
import { buttonClasses } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";
import { courseBuilder } from "@/content/course-builder";
import { courses as coursesCopy } from "@/content/courses";
import { listCourses } from "@/server/admin/content";
import { requireAdmin } from "@/server/auth/session";
import { enrolmentCounts } from "@/server/courses/courses";
import { deleteCourseAction, setCourseActiveAction } from "../actions";

export const metadata: Metadata = { title: copy.courses.metaTitle };

const text = copy.courses;
const review = coursesCopy.doctor.status;
const reviewBadge = { pending: "orange", published: "success", rejected: "gold" } as const;

export default async function CoursesPage({
  searchParams,
}: PageProps<"/admin/content/courses">) {
  await requireAdmin("content");
  const [courses, params] = await Promise.all([listCourses(), searchParams]);
  const enrolled = await enrolmentCounts(courses.map((course) => course.id));

  return (
    <>
      <AdminPageHeader
        eyebrow={text.eyebrow}
        title={text.title}
        description={text.description}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/content/courses/import" className={buttonClasses({ variant: "secondary" })}>
              <Upload aria-hidden className="size-4.5" />
              {courseBuilder.list.import}
            </Link>
            {/* A file download, not a page: a plain link, not next/link. */}
            <a href="/admin/content/courses/export?format=json" download className={buttonClasses({ variant: "secondary" })}>
              <Download aria-hidden className="size-4.5" />
              {courseBuilder.list.export}
            </a>
            <Link href="/admin/content/courses/new" className={buttonClasses()}>
              <Plus aria-hidden className="size-4.5" />
              {text.add}
            </Link>
          </div>
        }
      />
      <Notice notice={parseNotice(params.notice)} />
      {params.error === "enrolments" && (
        <FormAlert className="mt-6">{coursesCopy.admin.errors.hasEnrolments}</FormAlert>
      )}
      <DataTable caption={text.title} className="mt-6">
        <THead>
          <Th>{courseBuilder.list.columns.active}</Th>
          <Th>{text.columns.title}</Th>
          <Th>{text.columns.instructor}</Th>
          <Th>{coursesCopy.admin.statusColumn}</Th>
          <Th>{courseBuilder.list.columns.state}</Th>
          <Th>{text.columns.duration}</Th>
          <Th>{courseBuilder.list.columns.enrolled}</Th>
          <Th>{text.columns.sortOrder}</Th>
          <Th>
            <span className="sr-only">{text.columns.actions}</span>
          </Th>
        </THead>
        <TBody>
          {courses.length === 0 && (
            <EmptyRow colSpan={9}>{text.empty}</EmptyRow>
          )}
          {courses.map((course) => (
            <Tr key={course.id}>
              <Td label={courseBuilder.list.columns.active}>
                <CourseActiveToggle
                  id={course.id}
                  title={course.title}
                  active={course.active}
                  action={setCourseActiveAction}
                />
              </Td>
              <Td>
                <span className="block font-bold break-words text-ink">
                  {course.title}
                </span>
                <code className="block text-small text-muted">{course.key}</code>
              </Td>
              <Td label={text.columns.instructor}>
                {course.instructor ?? text.notSet}
                <span className="block text-small text-muted">
                  {course.author ? coursesCopy.review.by(course.author.name) : coursesCopy.review.staffMade}
                </span>
              </Td>
              <Td label={coursesCopy.admin.statusColumn}>
                <Badge variant={reviewBadge[course.status]}>{review[course.status]}</Badge>
              </Td>
              <Td label={courseBuilder.list.columns.state}>
                {courseBuilder.basic.stateLabels[course.offerState]}
                {course.badge && <span className="block text-small text-muted">{course.badge}</span>}
              </Td>
              <Td label={text.columns.duration}>
                {course.duration ?? text.notSet}
              </Td>
              <Td label={courseBuilder.list.columns.enrolled}>
                {((enrolled.get(course.id) ?? 0) + course.enrolledBase).toLocaleString("en-IN")}
              </Td>
              <Td label={text.columns.sortOrder}>{course.sortOrder}</Td>
              <Td>
                <Link
                  href={`/admin/content/courses/${course.id}`}
                  className="mb-2 inline-flex min-h-11 items-center text-sm font-extrabold text-brand hover:underline"
                >
                  {courseBuilder.list.view}
                </Link>
                <RowActions
                  editHref={`/admin/content/courses/${course.id}/edit`}
                  deleteAction={deleteCourseAction}
                  id={course.id}
                  name={course.title}
                />
              </Td>
            </Tr>
          ))}
        </TBody>
      </DataTable>
    </>
  );
}
