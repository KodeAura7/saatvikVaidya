import { newItemId, sectionBlocks, type SectionInput } from "./course-sections";

// Courses made before the course builder keep their page text in separate
// columns. This turns them into tabs so staff can edit them in the builder.

type LegacyCourse = {
  audience: string | null;
  explore: string | null;
  takeaway: string | null;
  programmeStatus: string | null;
  overviewNote: string | null;
  videoUrl: string | null;
  documentsNote: string | null;
  documentLabel: string | null;
  documentUrl: string | null;
};

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const paragraphs = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");

const blank = (kind: SectionInput["kind"], bodyHtml: string): SectionInput => ({
  kind,
  customName: "",
  bodyHtml,
  media: null,
  active: true,
  inSidebar: false,
  layout: [...sectionBlocks],
  items: [],
  buttons: [],
});

export function legacySections(course: LegacyCourse): SectionInput[] {
  const result: SectionInput[] = [];
  if (course.audience) result.push(blank("audience", paragraphs(course.audience)));
  if (course.explore) {
    const lines = course.explore.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    result.push(blank("explore", `<ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`));
  }
  if (course.takeaway) result.push(blank("takeaway", paragraphs(course.takeaway)));
  if (course.programmeStatus) {
    result.push({ ...blank("other", paragraphs(course.programmeStatus)), customName: "Programme status" });
  }
  if (course.videoUrl || course.overviewNote) {
    const section = blank("overview", course.overviewNote ? paragraphs(course.overviewNote) : "");
    if (course.videoUrl) {
      const id = newItemId();
      section.items = [{ id, type: "video", label: "Watch the overview", src: course.videoUrl }];
      section.buttons = [{ label: "Watch the overview", action: "preview", itemId: id }];
    }
    result.push(section);
  }
  if (course.documentUrl || course.documentsNote) {
    const section = blank("documents", course.documentsNote ? paragraphs(course.documentsNote) : "");
    if (course.documentUrl && /^https:\/\//.test(course.documentUrl)) {
      const id = newItemId();
      const label = course.documentLabel ?? "Course outline";
      section.items = [{ id, type: "link", label, src: course.documentUrl }];
      section.buttons = [{ label, action: "preview", itemId: id }];
    }
    result.push(section);
  }
  return result;
}
