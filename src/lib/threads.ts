// Thread (Dr. Talk) rules shared by the server and the pages. Text lives in
// src/content/threads.ts.

import { categories, categoryOf, identityLabelOf, type CategoryRole } from "@/lib/categories";
import type { TagView } from "@/lib/tags";

/**
 * A topic a thread is filed under ("Kidney care", "Women's health"...).
 * Admins manage them at /admin/content/thread-categories.
 */
export type ThreadCategoryView = { id: number; key: string; name: string };

export const threadLimits = {
  title: 160,
  body: 5000,
  reply: 2000,
  page: 20,
  /** Top-level replies read at a time on a thread (replies to them come along). */
  replyPage: 50,
  previewChars: 220,
} as const;

/** A place in a newest-first list: the feed ("load more") or a reply list. */
export type ListCursor = { createdAt: Date; id: number };

/** The text form of a cursor, safe to put in an address: "1766000000000_42". */
export function encodeCursor(cursor: ListCursor): string {
  return `${cursor.createdAt.getTime()}_${cursor.id}`;
}

/** The cursor in `text`, or null if it isn't one (a bad address just starts over). */
export function parseCursor(text: unknown): ListCursor | null {
  if (typeof text !== "string") return null;
  const match = /^(\d{1,15})_(\d{1,10})$/.exec(text);
  if (!match) return null;
  const createdAt = new Date(Number(match[1]));
  const id = Number(match[2]);
  return Number.isNaN(createdAt.getTime()) || id < 1 ? null : { createdAt, id };
}

/** A poll has 2 to 6 choices of up to 120 characters; the thread title is the question. */
export const pollLimits = { min: 2, max: 6, option: 120 } as const;

export type ThreadImageType = "image/png" | "image/jpeg" | "image/webp";

/** Images on a thread: up to 4 PNG, JPEG or WebP files of up to 5 MB each, checked again on the server from the file's bytes. */
export const threadImageUpload = {
  maxCount: 4,
  maxBytes: 5 * 1024 * 1024,
  types: {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
  } satisfies Record<ThreadImageType, string>,
} as const;

export type ThreadVideoType = "video/mp4" | "video/webm";

/**
 * A video uploaded with a post or a reply: one MP4 or WebM of up to 40 MB.
 * The type is read from the file's first bytes on the server; the video is
 * streamed back with byte ranges so it can be played and skipped through.
 */
export const threadVideoUpload = {
  maxCount: 1,
  maxBytes: 40 * 1024 * 1024,
  types: {
    "video/mp4": "mp4",
    "video/webm": "webm",
  } satisfies Record<ThreadVideoType, string>,
} as const;

/** Photos on a reply: up to two images (same types and size as a post's), or one video. */
export const replyMediaUpload = { maxPhotos: 2, maxVideos: 1 } as const;

/** True for a stored content type that is a video (`video/mp4`). */
export const isVideoType = (contentType: string): boolean => contentType.startsWith("video/");

/** The two topics a post may be marked a "Clinical case" in. */
export const clinicalCaseTopicKeys = ["case-study", "clinical-discussion"] as const;

/** Account categories whose approved members may open restricted clinical cases (professionals, not trade). */
export const restrictedAccessRoles: readonly CategoryRole[] = [
  "doctor",
  "student",
  "yoga_teacher",
  "other_healthcare",
  "therapist",
  "clinic",
  "hospital",
  "college",
];

/**
 * May this member open restricted clinical cases? Only when our team has
 * approved their professional profile in a professional category (or they are
 * staff). A pending, rejected or unverified member, a trade account or a
 * customer may not. The server reads this fresh on every request.
 */
export function canOpenRestrictedCases(user: {
  userTypeKey: string;
  verificationStatus: string;
  isStaff?: boolean;
} | null): boolean {
  if (!user) return false;
  if (user.isStaff) return true;
  if (user.verificationStatus !== "approved") return false;
  const role = categoryOf(user.userTypeKey)?.role;
  return role !== undefined && restrictedAccessRoles.includes(role);
}

/** What one member may do in Dr. Talk (the spec's capability matrix). */
export type ThreadCapabilities = {
  /** Reply or comment (text) on an open post. */
  comment: boolean;
  /** Start a text post. */
  text: boolean;
  /** Attach photos, a video link or a video to a post. */
  media: boolean;
  /** Start a poll. */
  poll: boolean;
};

const commentOnly: ThreadCapabilities = { comment: true, text: false, media: false, poll: false };
const everything: ThreadCapabilities = { comment: true, text: true, media: true, poll: true };

const commentAndText: ThreadCapabilities = { comment: true, text: true, media: false, poll: false };

/**
 * THE one table of who may publish, by account category, once the account is
 * approved (the spec's capability matrix, built from src/lib/categories.ts):
 * - Doctors of every system (including allopathic), students and interns,
 *   yoga teachers, Other Healthcare Professionals, clinics, hospitals and
 *   colleges: comment, text, media and polls.
 * - Therapist / Nursing Professionals: comment and text only.
 * - Medical Representatives, pharmacies, stockists, manufacturers,
 *   Individual Customers and Other: comment only, like anyone not approved.
 * A category change alone grants nothing: the status must be approved.
 */
const publishingByRole: Readonly<Record<CategoryRole, ThreadCapabilities>> = {
  doctor: everything,
  student: everything,
  yoga_teacher: everything,
  other_healthcare: everything,
  clinic: everything,
  hospital: everything,
  college: everything,
  therapist: commentAndText,
  medical_rep: commentOnly,
  pharmacy: commentOnly,
  stockist: commentOnly,
  manufacturer: commentOnly,
  customer: commentOnly,
  other: commentOnly,
};

export const publishingByUserType: Readonly<Record<string, ThreadCapabilities>> =
  Object.fromEntries(categories.map((category) => [category.key, publishingByRole[category.role]]));

/**
 * Capabilities of a signed-in member (null = signed out: nothing). Every
 * signed-in member may comment; publishing needs an approved account of a
 * type in `publishingByUserType`. The server calls this on every write.
 */
export function getThreadCapabilities(
  user: { userTypeKey: string; verificationStatus: string } | null,
): ThreadCapabilities {
  if (!user) return { comment: false, text: false, media: false, poll: false };
  if (user.verificationStatus !== "approved") return commentOnly;
  return publishingByUserType[user.userTypeKey] ?? commentOnly;
}

/** May this member start any kind of post? (Shows the composer.) */
export const canPublish = (capabilities: ThreadCapabilities): boolean =>
  capabilities.text || capabilities.media || capabilities.poll;

/** A verified doctor of any system: the "verified doctor" tick and a public profile (not a posting right). */
export function isVerifiedDoctor(user: {
  userTypeKey: string;
  verificationStatus: string;
}): boolean {
  return categoryOf(user.userTypeKey)?.role === "doctor" && user.verificationStatus === "approved";
}

/** The 15 report reasons of the spec, in order. */
export const reportReasons = [
  "Abusive or Offensive Language",
  "Bullying or Harassment",
  "Discrimination or Hate Speech",
  "False or Misleading Medical Information",
  "Patient Privacy Violation",
  "Fake Identity or Qualification",
  "Personal Attack or False Allegation",
  "Advertisement or Self-Promotion",
  "Spam or Repeated Content",
  "Inappropriate Image or Video",
  "Copyright or Plagiarism",
  "Fraud or Suspicious Activity",
  "Unrelated Content",
  "Threats or Safety Concerns",
  "Other",
] as const;

/** Longest optional note a reporter may add. */
export const reportContextMax = 500;

/** Where a talk is in review. Only "published" talks are public. */
export const threadStatuses = [
  "published",
  "under_review",
  "changes_needed",
  "not_published",
  "withdrawn",
] as const;
export type ThreadStatus = (typeof threadStatuses)[number];

/** The decisions a reviewer can record (the author's withdrawal is not one). */
export const reviewDecisions = ["published", "under_review", "changes_needed", "not_published"] as const;
export type ReviewDecision = (typeof reviewDecisions)[number];

/** Limits of reviewer reasons and the author's appeal. */
export const moderationLimits = { reason: 500, appeal: 1000 } as const;

/** Signed-out visitors see this many full posts, then blurred previews. */
export const visitorGate = { fullPosts: 3, blurredPosts: 3, blurredChars: 80 } as const;

/** What the author of a held talk sees (and what they can do about it). */
export type HeldView = {
  status: Exclude<ThreadStatus, "published">;
  reason: string | null;
  /** The one appeal of a "not published" decision: not used yet. */
  canAppeal: boolean;
  appealed: boolean;
};

/**
 * Who wrote a post or a comment, as every reader sees it (B9). Only public
 * identity: never a phone number or an email.
 */
export type ThreadAuthor = {
  id: string;
  name: string;
  /** A verified doctor: has a public profile. */
  isDoctor: boolean;
  /** Readable category such as "Ayurveda Doctor" or "Yoga Teacher" (null for plain members). */
  categoryLabel: string | null;
  /** The role the member wrote in their submitted profile ("Panchakarma Consultant"); not checked. */
  roleText: string | null;
  /** Identity verified by our team: the orange tick (and nothing else). */
  verified: boolean;
  /** A professional category that is not verified yet: shown as "self-declared". */
  selfDeclared: boolean;
  /** A Saatvik Vaidya staff account (admin-authored posts are official). */
  official: boolean;
  /** May be followed from a post (verified professionals and the official account). */
  followable: boolean;
};

export const profilePath = (userId: string) =>
  `/doctor-talk/people/${encodeURIComponent(userId)}`;

/**
 * The public identity of an author (B9) from their account. Verified means
 * our team approved a category that needs checking; a professional category
 * that is not approved is "self-declared". Staff (admins) are the official
 * account: their posts are official, with no category to declare.
 */
export function authorIdentity(user: {
  id: string;
  name: string;
  userTypeKey: string;
  verificationStatus: string;
  isStaff: boolean;
  /** The designation from a submitted (not draft) professional profile. */
  designation: string | null;
}): ThreadAuthor {
  const category = categoryOf(user.userTypeKey);
  const needsChecking = category?.requiresVerification ?? false;
  const approved = user.verificationStatus === "approved";
  const verified = user.isStaff || (needsChecking && approved);
  const label = user.isStaff ? null : identityLabelOf(user.userTypeKey);
  return {
    id: user.id,
    name: user.name,
    isDoctor: !user.isStaff && isVerifiedDoctor(user),
    categoryLabel: label,
    roleText: user.isStaff ? null : user.designation?.trim() || null,
    verified,
    selfDeclared: !user.isStaff && needsChecking && !approved && label !== null,
    official: user.isStaff,
    followable: verified,
  };
}

/** A person in a profile's followers or following list. */
export type PersonView = Pick<ThreadAuthor, "id" | "name" | "isDoctor"> & { followedByMe: boolean };

/** A doctor's public Dr. Talk profile, as one signed-in member sees it. */
export type ProfileView = {
  id: string;
  name: string;
  isDoctor: boolean;
  isMe: boolean;
  followedByMe: boolean;
  postCount: number;
  followerCount: number;
  followingCount: number;
  memberSince: string;
};

export type ThreadView = {
  id: number;
  /** Null for older threads, or when the category was deleted or hidden. */
  category: { key: string; name: string } | null;
  title: string;
  body: string;
  author: ThreadAuthor;
  createdAt: string;
  replyCount: number;
  likeCount: number;
  likedByMe: boolean;
  /** In the viewer's "Saved" list. */
  savedByMe: boolean;
  /** The viewer follows this talk's author. */
  authorFollowedByMe: boolean;
  poll: PollView | null;
  /** Image ids in order; each is served by /api/thread-images/[id]. */
  images: number[];
  /** Uploaded video ids (at most one), served with byte ranges by /api/thread-images/[id]. */
  videos: number[];
  /** A restricted clinical case: only verified professionals can open it. */
  clinicalCase: boolean;
  /** The tags the author chose (up to three); each opens the feed filtered to it. */
  tags: TagView[];
  /** A link shared with the talk; its thumbnail is `images[0]` (when it has one). */
  link: { url: string; title: string | null; host: string } | null;
  /** Pinned to the top of Dr. Talk by an admin. */
  pinned: boolean;
  /** Pinned to the top of the author's profile by the author. */
  profilePinned: boolean;
  /** The author closed comments: replies stay readable, new ones are not accepted. */
  commentsClosed: boolean;
  /** Set when the viewer is looking at a talk that is not published (author or reviewer). */
  held: HeldView | null;
  /** Why For You chose this post (a reason key from src/lib/talk-rank.ts); null elsewhere. */
  whyKey: string | null;
  /** The saved collection this post is filed in (Saved tab only). */
  collectionId: number | null;
};

/** A blurred teaser a signed-out visitor sees after the full posts: a cut of the start only. */
export type BlurredPreview = { id: number; title: string; snippet: string };

export type PollView = {
  options: { id: number; label: string; votes: number }[];
  totalVotes: number;
  /** The option this viewer voted for, if any. */
  myOptionId: number | null;
  /** Results show once the viewer has voted, and always to the thread's author. */
  showResults: boolean;
};

/** Whole-number percentage of the votes; 0 when nobody has voted. */
export function pollPercent(votes: number, total: number): number {
  return total === 0 ? 0 : Math.round((votes / total) * 100);
}

export type ReplyView = {
  id: number;
  body: string;
  author: ThreadAuthor;
  createdAt: string;
  /** Photos or a video attached to the reply, in order (see /api/thread-reply-media/[id]). */
  media: { id: number; kind: "image" | "video" }[];
  /** Replies to this reply, oldest first. Always empty on a nested reply (one level only). */
  replies: ReplyView[];
};

export type TextPart =
  | { type: "text"; value: string }
  | { type: "link"; value: string; href: string };

// A web address: http(s):// or www. up to the next space or "<". Punctuation
// that usually ends a sentence is trimmed off the end (see splitLinks).
const linkPattern = /\b(?:https?:\/\/|www\.)[^\s<]+/gi;

/**
 * Splits plain text into text and web links, so pasted links can be shown
 * as links. Only http and https addresses become links; "www." gets
 * "https://" in front. Nothing in the text is ever treated as HTML.
 */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(linkPattern)) {
    let value = match[0];
    // Drop trailing punctuation, and a ")" that has no "(" in the link.
    for (;;) {
      const trimmed = value.replace(/[.,;:!?'"]+$/, "");
      const unbalanced =
        trimmed.endsWith(")") &&
        (trimmed.match(/\(/g)?.length ?? 0) <
          (trimmed.match(/\)/g)?.length ?? 0);
      const next = unbalanced ? trimmed.slice(0, -1) : trimmed;
      if (next === value) break;
      value = next;
    }
    const href = /^www\./i.test(value) ? `https://${value}` : value;
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      continue;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") continue;
    const start = match.index;
    if (start > last)
      parts.push({ type: "text", value: text.slice(last, start) });
    parts.push({ type: "link", value, href: url.href });
    last = start + value.length;
  }
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) });
  return parts;
}

/** A link on a talk is a web address of up to this many characters. */
export const linkMaxLength = 500;

/**
 * A pasted link as a clean http(s) address, or null if it isn't one.
 * "www.example.com/x" gets "https://" in front.
 */
export function normalizeLink(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > linkMaxLength || /\s/.test(text)) return null;
  const href = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password || !url.hostname.includes(".")) return null;
  return url.href.length <= linkMaxLength ? url.href : null;
}

/** The 11-character video id of a YouTube watch, short, shorts or embed link; else null. */
export function youtubeVideoId(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [first, second] = url.pathname.split("/").filter(Boolean);
    if (first === "watch") id = url.searchParams.get("v");
    else if (first === "shorts" || first === "embed" || first === "live")
      id = second ?? null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** The site name of a link for the card ("youtube.com"). */
export function linkHost(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}

/** The kinds of talk the feed's "All formats" drop-down filters by. */
export const threadFormats = ["text", "photo", "video", "poll"] as const;
export type ThreadFormat = (typeof threadFormats)[number];

/** Longest "Search discussions" text the feed accepts. */
export const threadSearchMax = 100;

const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);
const facebookHosts = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "web.facebook.com",
  "fb.watch",
]);
const youtubeId = /^[A-Za-z0-9_-]{11}$/;

/** "90", "1m30s" or "1h2m3s" (YouTube's t= parameter) in whole seconds. */
function startSeconds(raw: string | null): number {
  if (!raw) return 0;
  if (/^\d+s?$/.test(raw)) return Number.parseInt(raw, 10);
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(raw);
  if (!match) return 0;
  const [, h = "0", m = "0", sec = "0"] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(sec);
}

/**
 * The player address for a YouTube or Facebook video link, so the video
 * plays inside the talk instead of sending the member away. YouTube plays
 * from youtube-nocookie.com (no tracking cookies until the video starts).
 * Any other link, or one that isn't a video, gives null and stays a link card.
 */
export function videoEmbed(
  link: string,
): { provider: "youtube" | "facebook"; src: string } | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (youtubeHosts.has(host)) {
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1).split("/")[0]
        : url.pathname === "/watch"
          ? url.searchParams.get("v")
          : /^\/(?:embed|shorts|live|v)\/([^/?#]+)/.exec(url.pathname)?.[1];
    if (!id || !youtubeId.test(id)) return null;
    const start = startSeconds(url.searchParams.get("t") ?? url.searchParams.get("start"));
    const params = new URLSearchParams({ autoplay: "1", playsinline: "1", rel: "0" });
    if (start > 0) params.set("start", String(start));
    return {
      provider: "youtube",
      src: `https://www.youtube-nocookie.com/embed/${id}?${params}`,
    };
  }
  if (facebookHosts.has(host)) {
    const isVideo =
      host === "fb.watch" ||
      /\/(?:videos|reel|watch)(?:\/|$)/.test(url.pathname) ||
      (url.pathname.startsWith("/watch") && url.searchParams.has("v"));
    if (!isVideo) return null;
    url.protocol = "https:";
    const params = new URLSearchParams({
      href: url.href,
      show_text: "false",
      autoplay: "true",
    });
    return {
      provider: "facebook",
      src: `https://www.facebook.com/plugins/video.php?${params}`,
    };
  }
  return null;
}

/** How many talks one member may pin to their profile. */
export const profilePinLimit = 3;
