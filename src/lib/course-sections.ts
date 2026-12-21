import { z } from "zod";

// The course builder's shared rules: the tabs of a course page, the badges,
// the course states and the checks on what the form sends. Text for people
// lives in src/content/course-builder.ts.

export const courseOfferStates = ["OPEN", "CLOSED", "ARCHIVE", "COMING_SOON"] as const;
export type CourseOfferStateKey = (typeof courseOfferStates)[number];

/** The ready-made tab names; "other" lets staff type their own. */
export const sectionKinds = [
  "audience",
  "explore",
  "takeaway",
  "faculty",
  "overview",
  "documents",
  "other",
] as const;
export type SectionKind = (typeof sectionKinds)[number];

/** The blocks of a tab that staff can put in any order. */
export const sectionBlocks = ["media", "text", "files", "buttons"] as const;
export type SectionBlock = (typeof sectionBlocks)[number];
export const defaultBlockOrder: readonly SectionBlock[] = sectionBlocks;

/** A saved order, with anything missing added at the end and repeats dropped. */
export function normaliseBlockOrder(order: readonly string[] | null | undefined): SectionBlock[] {
  const result: SectionBlock[] = [];
  for (const block of order ?? []) {
    if ((sectionBlocks as readonly string[]).includes(block) && !result.includes(block as SectionBlock)) {
      result.push(block as SectionBlock);
    }
  }
  for (const block of sectionBlocks) if (!result.includes(block)) result.push(block);
  return result;
}

export const itemTypes = ["document", "video", "link", "photo"] as const;
export type ItemType = (typeof itemTypes)[number];

export const buttonActions = ["download", "preview"] as const;

/** Badge choices for a course tile; anything else is typed in ("Other"). */
export const badgePresets = ["NEW", "LIMITED TIME OFFER", "COMING SOON", "BESTSELLER", "FEW SEATS LEFT"] as const;

export const courseBuilderLimits = {
  sections: 20,
  items: 30,
  buttons: 10,
  bodyHtml: 20_000,
  label: 120,
  customName: 80,
  badge: 40,
} as const;

/** A file or picture of ours, or an https link. */
const FILE_PATH = /^\/api\/course-files\/\d+$/;

export function courseFileHref(id: number): string {
  return `/api/course-files/${id}`;
}

/** The id inside one of our file paths, or null for anything else. */
export function courseFileIdOf(src: string): number | null {
  const match = /^\/api\/course-files\/(\d+)$/.exec(src);
  return match ? Number(match[1]) : null;
}

const source = z
  .string()
  .trim()
  .max(300)
  .refine((value) => {
    if (FILE_PATH.test(value)) return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use an uploaded file or an https link.");

export const sectionMediaSchema = z.object({
  kind: z.enum(["image", "video"]),
  src: source,
  /** Videos only: play (muted) when the video scrolls into view. */
  autoplay: z.boolean().optional(),
});

export const sectionItemSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{4,16}$/),
  type: z.enum(itemTypes),
  label: z.string().trim().max(courseBuilderLimits.label),
  src: source,
});

export const sectionButtonSchema = z.object({
  label: z.string().trim().min(1).max(60),
  action: z.enum(buttonActions),
  itemId: z.string().regex(/^[a-z0-9]{4,16}$/),
});

export const sectionInputSchema = z
  .object({
    kind: z.enum(sectionKinds),
    customName: z.string().trim().max(courseBuilderLimits.customName).default(""),
    bodyHtml: z.string().max(courseBuilderLimits.bodyHtml * 2).default(""),
    media: sectionMediaSchema.nullable().default(null),
    active: z.boolean().default(true),
    inSidebar: z.boolean().default(false),
    layout: z.array(z.enum(sectionBlocks)).max(sectionBlocks.length).default([...sectionBlocks]),
    items: z.array(sectionItemSchema).max(courseBuilderLimits.items).default([]),
    buttons: z.array(sectionButtonSchema).max(courseBuilderLimits.buttons).default([]),
  })
  .superRefine((section, ctx) => {
    if (section.kind === "other" && section.customName === "") {
      ctx.addIssue({ code: "custom", path: ["customName"], message: "Enter a name for this tab." });
    }
    const ids = new Set(section.items.map((item) => item.id));
    if (section.buttons.some((button) => !ids.has(button.itemId))) {
      ctx.addIssue({ code: "custom", path: ["buttons"], message: "A button points at a file that was removed." });
    }
  });

export type SectionInput = z.infer<typeof sectionInputSchema>;
export type SectionItem = z.infer<typeof sectionItemSchema>;
export type SectionButton = z.infer<typeof sectionButtonSchema>;
export type SectionMedia = z.infer<typeof sectionMediaSchema>;

export const sectionsInputSchema = z.array(sectionInputSchema).max(courseBuilderLimits.sections);

/** The page's tab name for a section (the chosen heading, or the typed name). */
export function sectionTitle(
  section: { kind: string; customName: string | null },
  labels: Record<string, string>,
): string {
  if (section.kind === "other") return section.customName?.trim() || labels.other || "Other";
  return labels[section.kind] ?? section.kind;
}

/** A short random id for an item inside a section. */
export function newItemId(): string {
  return Math.random().toString(36).slice(2, 10).padEnd(6, "0");
}

/** A course key from its title: lowercase words joined by "-". */
export function keyFromTitle(title: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56)
    .replace(/-+$/, "");
  return base || "course";
}

/** First key not in `taken`: "ayurveda-guru", then "ayurveda-guru-2", "-3"... */
export function uniqueKey(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; n < 10_000; n += 1) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Upload limits for the course builder, by kind of file. */
export const courseUploadRules = {
  image: { maxBytes: 5 * 1024 * 1024, accept: "image/jpeg,image/png,image/webp" },
  document: { maxBytes: 25 * 1024 * 1024, accept: "application/pdf" },
  video: { maxBytes: 200 * 1024 * 1024, accept: "video/mp4,video/webm" },
} as const;
export type CourseUploadKind = keyof typeof courseUploadRules;
