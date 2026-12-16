import { z } from "zod";

// The /courses tabs: Courses, My classroom, Saatvik Live, Ebooks & resources,
// and Past batches & feedback. Shared by the page, the server reads and tests.

export const learningTabs = ["courses", "classroom", "live", "resources", "batches"] as const;
export type LearningTab = (typeof learningTabs)[number];

/** Link types an admin can pick for a resource. Ebooks come from the Ebook table. */
export const resourceLinkTypes = ["pdf", "video", "article", "link"] as const;
export type ResourceLinkType = (typeof resourceLinkTypes)[number];
export const resourceTypes = ["ebook", ...resourceLinkTypes] as const;
export type ResourceType = (typeof resourceTypes)[number];

export const feedbackLimits = { commentMin: 10, commentMax: 1000, ratingMin: 1, ratingMax: 5 } as const;

/** /courses?tab=…: the tab's address (the Courses tab is the plain page). */
export function learningTabHref(tab: LearningTab, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams(tab === "courses" ? extra : { tab, ...extra });
  const query = params.toString();
  return query ? `/courses?${query}` : "/courses";
}

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** Unknown or bad values fall back to "all" / the Courses tab. */
const querySchema = z.object({
  tab: z.preprocess(first, z.enum(learningTabs).catch("courses")).catch("courses"),
  q: z.preprocess(first, z.string().trim().max(100).catch("")).catch(""),
  type: z.preprocess(first, z.enum(resourceTypes).nullable().catch(null)).catch(null),
  topic: z.preprocess(first, z.string().trim().min(1).max(60).nullable().catch(null)).catch(null),
  course: z.preprocess(
    first,
    z
      .string()
      .trim()
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .nullable()
      .catch(null),
  ).catch(null),
});

export type LearningQuery = z.infer<typeof querySchema>;

export function parseLearningQuery(params: Record<string, string | string[] | undefined>): LearningQuery {
  return querySchema.parse({
    tab: params.tab ?? "courses",
    q: params.q ?? "",
    type: params.type ?? null,
    topic: params.topic ?? null,
    course: params.course ?? null,
  });
}

/** A row on the "Ebooks & resources" tab. */
export type ResourceItem = {
  key: string;
  title: string;
  description: string | null;
  type: ResourceType;
  topic: string;
  /** Where the title and the main button go. */
  href: string;
  /** External links open in a new tab. */
  external: boolean;
};

/** Search (title, description, topic; case-insensitive), then type and topic. */
export function filterResources(
  items: readonly ResourceItem[],
  filter: { q: string; type: ResourceType | null; topic: string | null },
): ResourceItem[] {
  const words = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
  const topic = filter.topic?.toLowerCase() ?? null;
  return items.filter((item) => {
    if (filter.type && item.type !== filter.type) return false;
    if (topic && item.topic.toLowerCase() !== topic) return false;
    const text = `${item.title} ${item.description ?? ""} ${item.topic}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Topics for the filter, A–Z, without repeats (case-insensitive). */
export function resourceTopics(items: readonly ResourceItem[]): string[] {
  const seen = new Map<string, string>();
  for (const item of items) {
    const key = item.topic.toLowerCase();
    if (!seen.has(key)) seen.set(key, item.topic);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** A resource link: http(s) address or a site path. */
export function isResourceUrl(value: string): boolean {
  if (/^\/(?!\/)[^\s]*$/.test(value)) return true;
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

const titles = new Set(["dr", "dr.", "vd", "vd.", "vaidya", "prof", "prof."]);

/**
 * How a learner is named in public lists: first name and last initial, with
 * a "Dr" kept in front ("Dr Asha Rao" → "Dr Asha R."). Never the full name.
 */
export function learnerShortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Learner";
  const prefix = titles.has(parts[0].toLowerCase()) && parts.length > 1 ? `${parts.shift()} ` : "";
  const [firstName, ...rest] = parts;
  const last = rest.at(-1);
  return `${prefix}${firstName}${last ? ` ${last[0].toUpperCase()}.` : ""}`;
}

const monthKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
});
const monthLabelFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "long",
});

/** A batch is everyone who enrolled in the same India-time month: "2026-12". */
export function batchKey(date: Date): string {
  return monthKeyFormat.format(date).slice(0, 7);
}

/** "December 2026". */
export function batchLabel(date: Date): string {
  return monthLabelFormat.format(date);
}
