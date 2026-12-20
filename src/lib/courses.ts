// Course rules shared by the server, the forms and the pages (B1: buying a
// course; B2: doctors' own courses). Text lives in src/content/courses.ts.

/** SAC for commercial training and coaching services. */
export const COURSE_SAC_CODE = "999293";

export const courseHref = (key: string) => `/courses/${key}`;

/** The doctor's course area. */
export const doctorCoursesPath = "/doctor/courses";

export const courseLimits = {
  title: 160,
  tag: 60,
  body: 300,
  details: 5000,
  accessDetails: 2000,
  format: 80,
  duration: 40,
  reviewNote: 500,
  /** Highest price in rupees (including GST). */
  maxRupees: 500_000,
} as const;

/** Topic tiles on /courses. A course's `category` holds one of these keys. */
export const courseCategoryKeys = ["kidney", "digestive", "womens", "general"] as const;
export type CourseCategoryKey = (typeof courseCategoryKeys)[number];

export const courseStatuses = ["pending", "published", "rejected"] as const;
export type CourseStatusKey = (typeof courseStatuses)[number];

/** Approved Ayurveda doctors make and sell their own courses. */
export function canTeach(user: { userTypeKey: string; verificationStatus: string }): boolean {
  return user.userTypeKey === "doctor" && user.verificationStatus === "approved";
}

type SaleFields = {
  active: boolean;
  status: string;
  pricePaise: number | null;
  /** Open, closed, archive or coming soon; only an open course can be bought. */
  offerState?: string;
};

/** A course that can be bought now: shown, published and priced. */
export function courseForSale(course: SaleFields): boolean {
  return (
    course.active &&
    course.status === "published" &&
    (course.offerState === undefined || course.offerState === "OPEN") &&
    course.pricePaise !== null &&
    course.pricePaise > 0
  );
}

/** Listed on the site: shown and published (priced or not). */
/** Archived courses are not listed; people already enrolled can still open them. */
export const listedCourseWhere = {
  active: true,
  status: "published",
  offerState: { not: "ARCHIVE" },
} as const;

export type TextPart = { text: string; href?: string };

/**
 * Splits joining details into plain text and web links, so a buyer can tap
 * the meeting link instead of copying it. Only http(s) addresses become
 * links; a full stop or bracket right after the address stays text.
 */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"]+/g)) {
    const href = match[0].replace(/[.,;:!?)\]]+$/, "");
    const start = match.index;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: href, href });
    last = start + href.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
