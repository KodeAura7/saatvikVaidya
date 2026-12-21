import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { CourseImportForm } from "@/components/admin/course-import-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { admin as copy } from "@/content/admin";
import { courseBuilder } from "@/content/course-builder";
import { requireAdmin } from "@/server/auth/session";
import { importCoursesAction } from "./actions";

export const metadata: Metadata = { title: courseBuilder.transfer.importTitle };

export default async function ImportCoursesPage() {
  await requireAdmin("content", "/admin/content/courses/import");
  return (
    <>
      <Link
        href="/admin/content/courses"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {courseBuilder.transfer.back}
      </Link>
      <AdminPageHeader
        eyebrow={copy.courses.eyebrow}
        title={courseBuilder.transfer.importTitle}
        description={courseBuilder.transfer.importDescription}
      />
      <CourseImportForm action={importCoursesAction} />
    </>
  );
}
