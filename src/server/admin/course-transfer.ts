import "server-only";
import { z } from "zod";
import { courseOfferStates, courseFileIdOf, sectionInputSchema, type SectionInput } from "@/lib/course-sections";
import { db } from "@/server/db";
import { readCourseSections, saveCourseSections } from "@/server/courses/builder";
import { createdFields, logAdminAction } from "./audit";

// Courses export to one JSON file and import from it. Uploaded files (pictures,
// videos, documents) stay on the server they were uploaded to, so an import
// keeps links (https) and text but drops those, and staff upload them again.

const FORMAT = "saatvik-courses";
export const COURSE_IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const COURSE_IMPORT_MAX_COURSES = 100;

const text = (max: number) => z.string().trim().max(max);
const optional = (max: number) => text(max).nullable().default(null);

const importedCourse = z.object({
  key: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64),
  title: text(160).min(1),
  tag: text(60).default("Course"),
  body: text(300).default(""),
  instructor: optional(80),
  duration: optional(40),
  metaLabel: text(40).default("Duration"),
  metaValue: text(80).default("Self-paced"),
  videoUrl: optional(300),
  linkLabel: text(80).default("View course"),
  linkHref: optional(200),
  contactNumber: optional(20),
  offerState: z.enum(courseOfferStates).default("OPEN"),
  badge: optional(40),
  pricePaise: z.number().int().min(0).max(100_000_000).nullable().default(null),
  gstRate: z.number().int().min(0).max(28).default(18),
  details: optional(5000),
  accessDetails: optional(2000),
  showPageImage: z.boolean().default(false),
  sections: z.array(z.unknown()).max(20).default([]),
});

const envelope = z.object({
  format: z.literal(FORMAT),
  courses: z.array(z.unknown()).max(COURSE_IMPORT_MAX_COURSES),
});

/** Every course with its tabs, as the text of a JSON file. Written to the admin log. */
export async function coursesJson(actorId: string): Promise<{ json: string; fileName: string; count: number }> {
  const rows = await db.courseTeaser.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1000 });
  const courses = [];
  for (const row of rows) {
    const sections = await readCourseSections(row.id);
    courses.push({
      key: row.key,
      title: row.title,
      tag: row.tag,
      body: row.body,
      instructor: row.instructor,
      duration: row.duration,
      metaLabel: row.metaLabel,
      metaValue: row.metaValue,
      videoUrl: row.videoUrl,
      linkLabel: row.linkLabel,
      linkHref: row.linkHref,
      contactNumber: row.contactNumber,
      offerState: row.offerState,
      badge: row.badge,
      pricePaise: row.pricePaise,
      gstRate: row.gstRate,
      details: row.details,
      accessDetails: row.accessDetails,
      showPageImage: row.showPageImage,
      sections: sections.map(({ kind, customName, bodyHtml, media, active, inSidebar, layout, items, buttons }) => ({
        kind, customName: customName ?? "", bodyHtml, media, active, inSidebar, layout, items, buttons,
      })),
    });
  }
  await db.$transaction((tx) =>
    logAdminAction(tx, {
      actorId,
      action: "export.courses",
      resource: "CourseTeaser",
      resourceId: "all",
      changes: { rows: { from: null, to: courses.length } },
    }),
  );
  const day = new Date().toISOString().slice(0, 10);
  return { json: JSON.stringify({ format: FORMAT, courses }, null, 2), fileName: `courses-${day}.json`, count: courses.length };
}

const ownFile = (src: string) => courseFileIdOf(src) !== null;

/** A section without anything that points at a file on the other server. */
export function withoutOwnFiles(section: SectionInput): SectionInput {
  const items = section.items.filter((item) => !ownFile(item.src));
  const ids = new Set(items.map((item) => item.id));
  return {
    ...section,
    bodyHtml: section.bodyHtml.replace(/<img\b[^>]*\/api\/course-files\/\d+[^>]*>/gi, ""),
    media: section.media && ownFile(section.media.src) ? null : section.media,
    items,
    buttons: section.buttons.filter((button) => ids.has(button.itemId)),
  };
}

export type ImportResult = { ok: true; added: number; skipped: number } | { ok: false; error: "unreadable" | "none" };

/** Adds the courses in the file whose key is free. They start hidden so staff can check them first. */
export async function importCourses(raw: string, actorId: string): Promise<ImportResult> {
  let data: z.infer<typeof envelope>;
  try {
    const parsed = envelope.safeParse(JSON.parse(raw));
    if (!parsed.success) return { ok: false, error: "unreadable" };
    data = parsed.data;
  } catch {
    return { ok: false, error: "unreadable" };
  }
  let added = 0;
  let skipped = 0;
  for (const entry of data.courses) {
    const course = importedCourse.safeParse(entry);
    if (!course.success) {
      skipped += 1;
      continue;
    }
    const { sections: rawSections, ...fields } = course.data;
    const sections = rawSections.flatMap((section) => {
      const parsed = sectionInputSchema.safeParse(section);
      return parsed.success ? [withoutOwnFiles(parsed.data)] : [];
    });
    const created = await db.$transaction(async (tx) => {
      if (await tx.courseTeaser.findUnique({ where: { key: fields.key }, select: { id: true } })) return false;
      const row = await tx.courseTeaser.create({
        data: { ...fields, active: false, sortOrder: 100, showPageImage: false, sameImage: true },
      });
      await saveCourseSections(tx, row.id, sections, null);
      await logAdminAction(tx, {
        actorId,
        action: "course.create",
        resource: "CourseTeaser",
        resourceId: row.id,
        changes: createdFields({ key: fields.key, imported: true }),
      });
      return true;
    });
    if (created) added += 1;
    else skipped += 1;
  }
  return added === 0 && skipped === 0 ? { ok: false, error: "none" } : { ok: true, added, skipped };
}
