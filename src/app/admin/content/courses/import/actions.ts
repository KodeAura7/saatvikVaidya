"use server";

import { revalidatePath } from "next/cache";
import { courseBuilder } from "@/content/course-builder";
import { COURSE_IMPORT_MAX_BYTES, importCourses } from "@/server/admin/course-transfer";
import type { FormState } from "@/server/admin/form";
import { requireAdmin } from "@/server/auth/session";

const t = courseBuilder.transfer;

/** Reads the uploaded courses file and adds its courses. */
export async function importCoursesAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireAdmin("content", "/admin/content/courses/import");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: t.errors.file };
  if (file.size > COURSE_IMPORT_MAX_BYTES) return { status: "error", message: t.errors.tooLarge };
  const result = await importCourses(await file.text(), user.id);
  if (!result.ok) return { status: "error", message: result.error === "none" ? t.errors.none : t.errors.unreadable };
  revalidatePath("/admin/content/courses");
  revalidatePath("/courses", "layout");
  return { status: "success", message: t.done(result.added, result.skipped) };
}
