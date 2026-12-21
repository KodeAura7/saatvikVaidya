import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import {
  courseFileHref,
  courseFileIdOf,
  courseUploadRules,
  keyFromTitle,
  uniqueKey,
  type CourseUploadKind,
  normaliseBlockOrder,
  type SectionBlock,
  type SectionButton,
  type SectionInput,
  type SectionItem,
  type SectionMedia,
} from "@/lib/course-sections";
import { cleanRichText, isEmptyRichText } from "@/lib/rich-text";
import { db } from "@/server/db";
import { getStorage, deleteFilesQuietly, newFileKey } from "@/server/storage";
import { checkUpload, cleanFileName } from "@/server/storage/files";
import { enrolledCourseIds } from "./courses";

// Course builder: the tabs of a course page, the files staff upload for them
// and a key made from the course's title.

/** A key from the title that no other course uses. */
export async function newUniqueCourseKey(title: string): Promise<string> {
  const base = keyFromTitle(title);
  const rows = await db.courseTeaser.findMany({
    where: { key: { startsWith: base } },
    select: { key: true },
  });
  return uniqueKey(base, new Set(rows.map((row) => row.key)));
}

// ─── Files ──────────────────────────────────────────────────────────────────

const typeExtension = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
} as const;

export type CourseUploadError = "empty" | "tooLarge" | "fileType";

export async function uploadCourseFile(input: {
  kind: CourseUploadKind;
  bytes: Uint8Array;
  fileName: string;
  actorId: string;
}): Promise<
  | { ok: true; file: { id: number; name: string; href: string; contentType: string; sizeBytes: number } }
  | { ok: false; error: CourseUploadError }
> {
  const rule = courseUploadRules[input.kind];
  const allowed = rule.accept.split(",");
  const types = Object.fromEntries(
    allowed.map((type) => [type, typeExtension[type as keyof typeof typeExtension]]),
  ) as Record<string, string>;
  const checked = checkUpload(input.bytes, { maxBytes: rule.maxBytes, types });
  if (!checked.ok) return checked;
  const fileKey = newFileKey("course-files", input.actorId, checked.extension);
  await getStorage().put(fileKey, input.bytes);
  const name = cleanFileName(input.fileName, checked.extension);
  const row = await db.courseFile.create({
    data: {
      fileKey,
      name,
      contentType: checked.contentType,
      sizeBytes: input.bytes.byteLength,
      uploadedBy: input.actorId,
    },
  });
  return {
    ok: true,
    file: {
      id: row.id,
      name,
      href: courseFileHref(row.id),
      contentType: checked.contentType,
      sizeBytes: row.sizeBytes,
    },
  };
}

export type ServableCourseFile = { fileKey: string; name: string; contentType: string };

/**
 * A course file for this viewer, or null. Staff see every file; everyone
 * else only files of a listed course (and enrolled buyers keep theirs).
 */
export async function findServableCourseFile(
  id: number,
  viewer: { id: string; isAdmin: boolean } | null,
): Promise<ServableCourseFile | null> {
  const file = await db.courseFile.findUnique({
    where: { id },
    include: { course: { select: { id: true, active: true, status: true, offerState: true } } },
  });
  if (!file) return null;
  const result = { fileKey: file.fileKey, name: file.name, contentType: file.contentType };
  if (viewer?.isAdmin) return result;
  const course = file.course;
  if (!course) return null;
  if (course.active && course.status === "published" && course.offerState !== "ARCHIVE") return result;
  if (viewer && (await enrolledCourseIds(viewer.id, [course.id])).has(course.id)) return result;
  return null;
}

// ─── Sections ───────────────────────────────────────────────────────────────

export type CourseSectionView = {
  id: number;
  kind: string;
  customName: string | null;
  bodyHtml: string;
  media: SectionMedia | null;
  active: boolean;
  inSidebar: boolean;
  layout: SectionBlock[];
  items: SectionItem[];
  buttons: SectionButton[];
};

function asArray<T>(value: Prisma.JsonValue | null): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export async function readCourseSections(courseId: number): Promise<CourseSectionView[]> {
  const rows = await db.courseSection.findMany({
    where: { courseId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    customName: row.customName,
    bodyHtml: row.bodyHtml ? cleanRichText(row.bodyHtml) : "",
    media: (row.media as SectionMedia | null) ?? null,
    active: row.active,
    inSidebar: row.inSidebar,
    layout: normaliseBlockOrder(asArray<string>(row.layout)),
    items: asArray<SectionItem>(row.items),
    buttons: asArray<SectionButton>(row.buttons),
  }));
}

/** Every uploaded file a course's tabs and tile image point at. */
function referencedFileIds(sections: readonly SectionInput[], imageSrcs: readonly (string | null)[]): number[] {
  const ids = new Set<number>();
  const add = (src: string | null | undefined) => {
    const id = src ? courseFileIdOf(src) : null;
    if (id !== null) ids.add(id);
  };
  for (const src of imageSrcs) add(src);
  for (const section of sections) {
    add(section.media?.src);
    for (const item of section.items) add(item.src);
    for (const match of section.bodyHtml.matchAll(/\/api\/course-files\/(\d+)/g)) ids.add(Number(match[1]));
  }
  return [...ids];
}

/**
 * Replaces a course's tabs with `sections` (in order). Cleans the rich text,
 * links the uploaded files to the course and removes files it no longer uses.
 */
export async function saveCourseSections(
  tx: Prisma.TransactionClient,
  courseId: number,
  sections: readonly SectionInput[],
  imageSrcs: string | null | readonly (string | null)[],
): Promise<string[]> {
  await tx.courseSection.deleteMany({ where: { courseId } });
  for (const [index, section] of sections.entries()) {
    const body = cleanRichText(section.bodyHtml);
    await tx.courseSection.create({
      data: {
        courseId,
        sortOrder: index,
        kind: section.kind,
        customName: section.kind === "other" ? section.customName : null,
        bodyHtml: isEmptyRichText(body) ? null : body,
        media: section.media ?? undefined,
        active: section.active,
        inSidebar: section.inSidebar,
        layout: normaliseBlockOrder(section.layout),
        items: section.items.length ? section.items : undefined,
        buttons: section.buttons.length ? section.buttons : undefined,
      },
    });
  }
  const used = referencedFileIds(sections, Array.isArray(imageSrcs) ? imageSrcs : [imageSrcs as string | null]);
  // Only claim files that are unattached or already this course's.
  await tx.courseFile.updateMany({
    where: { id: { in: used }, OR: [{ courseId: null }, { courseId }] },
    data: { courseId },
  });
  const unused = await tx.courseFile.findMany({
    where: { courseId, id: { notIn: used } },
    select: { id: true, fileKey: true },
  });
  if (unused.length) await tx.courseFile.deleteMany({ where: { id: { in: unused.map((f) => f.id) } } });
  return unused.map((file) => file.fileKey);
}

export async function removeStoredFiles(keys: string[]): Promise<void> {
  if (keys.length) await deleteFilesQuietly(keys);
}
