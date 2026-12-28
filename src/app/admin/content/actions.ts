"use server";

import { revalidatePath, updateTag } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { z } from "zod";
import { admin as copy } from "@/content/admin";
import {
  brandInputSchema,
  courseInputSchema,
  createContent,
  deleteContent,
  keySchema,
  reelInputSchema,
  updateContent,
  type ContentKind,
} from "@/server/admin/content";
import {
  fieldErrorsOf,
  formValues,
  intId,
  type FormState,
} from "@/server/admin/form";
import {
  createQuiz,
  deleteQuiz,
  quizInputSchema,
  updateQuiz,
} from "@/server/admin/quiz";
import { requireAdmin } from "@/server/auth/session";
import { contentTags } from "@/server/content/cache";
import { newUniqueCourseKey, removeStoredFiles, saveCourseSections } from "@/server/courses/builder";
import { hasEnrolments, reviewCourse } from "@/server/courses/courses";
import { courseBuilder as builderCopy } from "@/content/course-builder";
import { sectionsInputSchema, type SectionInput } from "@/lib/course-sections";
import { logAdminAction, diffFields } from "@/server/admin/audit";
import { db } from "@/server/db";

// Server actions for /admin/content/*. Each checks the admin session itself,
// validates with Zod and, for homepage content, expires the homepage cache
// so the change shows at once.

const listPath: Record<ContentKind | "quiz", string> = {
  reel: "/admin/content/reels",
  brand: "/admin/content/brands",
  course: "/admin/content/courses",
  quiz: "/admin/content/quiz",
};

const schemas: Record<ContentKind, z.ZodType> = {
  reel: reelInputSchema,
  brand: brandInputSchema,
  course: courseInputSchema,
};

function afterChange(kind: ContentKind | "quiz") {
  // The homepage reads the quiz schedule on every visit, so there is nothing to refresh.
  if (kind !== "quiz") updateTag(contentTags.home);
  revalidatePath("/admin", "layout");
  // A brand's professional discount changes prices on product pages, the
  // listing, the cart and checkout.
  if (kind === "brand") {
    revalidatePath("/products", "layout");
    revalidatePath("/launch", "layout");
    revalidatePath("/cart");
    revalidatePath("/checkout");
  }
}

/** The course form's tabs, sent as one JSON field. Null when it can't be read. */
function parseSections(values: Record<string, string>): SectionInput[] | null {
  if (!values.sections) return [];
  try {
    const parsed = sectionsInputSchema.safeParse(JSON.parse(values.sections));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function create(
  kind: ContentKind,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("content");
  const values = formValues(formData);
  const isCourse = kind === "course";
  const parsed = schemas[kind].safeParse(values);
  // A course's key is made from its title; the others are typed in.
  const key = isCourse
    ? parsed.success
      ? { success: true as const, data: await newUniqueCourseKey((parsed.data as { title: string }).title) }
      : { success: true as const, data: "" }
    : keySchema.safeParse(values.key);
  const sections = isCourse ? parseSections(values) : [];
  if (!key.success || !parsed.success || sections === null) {
    return {
      status: "error",
      fieldErrors: {
        ...(parsed.success ? {} : fieldErrorsOf(parsed.error)),
        ...(key.success ? {} : { key: copy.common.keyHelp }),
        ...(sections === null ? { sections: builderCopy.errors.sectionsBroken } : {}),
      },
      values,
    };
  }
  const result = await createContent(
    kind,
    key.data,
    // Safe: parsed by this kind's own schema just above.
    parsed.data as Parameters<typeof createContent>[2],
    user.id,
  );
  if (!result.ok) {
    return { status: "error", fieldErrors: result.fieldErrors, values };
  }
  if (isCourse) {
    const { imageSrc, pageImageSrc } = parsed.data as { imageSrc: string | null; pageImageSrc: string | null };
    await db.$transaction((tx) => saveCourseSections(tx, result.id, sections ?? [], [imageSrc, pageImageSrc]));
  }
  afterChange(kind);
  redirect(`${listPath[kind]}?notice=created`);
}

async function update(
  kind: ContentKind,
  rawId: number,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(rawId);
  if (!id.success) notFound();
  const values = formValues(formData);
  const parsed = schemas[kind].safeParse(values);
  const sections = kind === "course" ? parseSections(values) : [];
  if (!parsed.success || sections === null) {
    return {
      status: "error",
      fieldErrors: {
        ...(parsed.success ? {} : fieldErrorsOf(parsed.error)),
        ...(sections === null ? { sections: builderCopy.errors.sectionsBroken } : {}),
      },
      values,
    };
  }
  const result = await updateContent(
    kind,
    id.data,
    // Safe: parsed by this kind's own schema just above.
    parsed.data as Parameters<typeof updateContent>[2],
    user.id,
  );
  if (!result) return { status: "error", message: copy.common.notFound };
  if (!result.ok) {
    return { status: "error", fieldErrors: result.fieldErrors, values };
  }
  if (kind === "course") {
    const { imageSrc, pageImageSrc } = parsed.data as { imageSrc: string | null; pageImageSrc: string | null };
    const unused = await db.$transaction((tx) => saveCourseSections(tx, id.data, sections ?? [], [imageSrc, pageImageSrc]));
    await removeStoredFiles(unused);
  }
  afterChange(kind);
  revalidatePath("/courses", "layout");
  redirect(`${listPath[kind]}?notice=saved`);
}

async function remove(kind: ContentKind, formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) notFound();
  // A paid course keeps its page for the buyers (B1): hide it instead.
  if (kind === "course" && (await hasEnrolments(id.data))) {
    redirect(`${listPath.course}?error=enrolments`);
  }
  // Its uploaded files go with it (read before the course row disappears).
  const files = kind === "course" ? await db.courseFile.findMany({ where: { courseId: id.data }, select: { id: true, fileKey: true } }) : [];
  await deleteContent(kind, id.data, user.id);
  if (files.length) {
    await db.courseFile.deleteMany({ where: { id: { in: files.map((file) => file.id) } } });
    await removeStoredFiles(files.map((file) => file.fileKey));
  }
  afterChange(kind);
  redirect(`${listPath[kind]}?notice=deleted`);
}

// Next needs each server action as its own exported async function.

export async function createReelAction(_: FormState, formData: FormData) {
  return create("reel", formData);
}
export async function updateReelAction(
  id: number,
  _: FormState,
  formData: FormData,
) {
  return update("reel", id, formData);
}
export async function deleteReelAction(formData: FormData) {
  return remove("reel", formData);
}

export async function createBrandAction(_: FormState, formData: FormData) {
  return create("brand", formData);
}
export async function updateBrandAction(
  id: number,
  _: FormState,
  formData: FormData,
) {
  return update("brand", id, formData);
}
export async function deleteBrandAction(formData: FormData) {
  return remove("brand", formData);
}

export async function createCourseAction(_: FormState, formData: FormData) {
  return create("course", formData);
}
export async function updateCourseAction(
  id: number,
  _: FormState,
  formData: FormData,
) {
  return update("course", id, formData);
}
export async function deleteCourseAction(formData: FormData) {
  return remove("course", formData);
}

/** The Active switch on the course list: shows or hides a course on the site. */
export async function setCourseActiveAction(id: number, active: boolean): Promise<{ ok: boolean }> {
  const { user } = await requireAdmin("content");
  const parsed = intId.safeParse(id);
  if (!parsed.success) return { ok: false };
  const done = await db.$transaction(async (tx) => {
    const course = await tx.courseTeaser.findUnique({ where: { id: parsed.data }, select: { active: true } });
    if (!course) return false;
    if (course.active === active) return true;
    await tx.courseTeaser.update({ where: { id: parsed.data }, data: { active } });
    await logAdminAction(tx, {
      actorId: user.id,
      action: "course.update",
      resource: "CourseTeaser",
      resourceId: parsed.data,
      changes: diffFields({ active: course.active }, { active }),
    });
    return true;
  });
  if (!done) return { ok: false };
  afterChange("course");
  revalidatePath("/courses", "layout");
  return { ok: true };
}

/** Staff approve (list) or send back a doctor's course (B2). */
export async function reviewCourseAction(id: number, _: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireAdmin("content");
  const values = formValues(formData);
  const result = await reviewCourse(user.id, id, {
    decision: values.decision ?? "",
    note: values.note ?? "",
  });
  if (!result.ok) return { status: "error", message: result.error, fieldErrors: { note: result.error }, values };
  afterChange("course");
  revalidatePath(`/admin/content/courses/${id}/edit`);
  return { status: "success" };
}

// ─── Quiz ───────────────────────────────────────────────────────────────────

function parseQuiz(formData: FormData) {
  const values = formValues(formData);
  return { values, parsed: quizInputSchema.safeParse(values) };
}

export async function createQuizAction(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("content");
  const { values, parsed } = parseQuiz(formData);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  await createQuiz(parsed.data, user.id);
  afterChange("quiz");
  redirect(`${listPath.quiz}?notice=created`);
}

export async function updateQuizAction(
  rawId: number,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(rawId);
  if (!id.success) notFound();
  const { values, parsed } = parseQuiz(formData);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  const saved = await updateQuiz(id.data, parsed.data, user.id);
  if (saved === "locked") {
    return { status: "error", fieldErrors: { questions: copy.quiz.errors.locked }, values };
  }
  if (!saved) return { status: "error", message: copy.common.notFound };
  afterChange("quiz");
  redirect(`${listPath.quiz}?notice=saved`);
}

export async function deleteQuizAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) notFound();
  const deleted = await deleteQuiz(id.data, user.id);
  if (deleted === "locked") redirect(`${listPath.quiz}?error=played`);
  afterChange("quiz");
  redirect(`${listPath.quiz}?notice=deleted`);
}
