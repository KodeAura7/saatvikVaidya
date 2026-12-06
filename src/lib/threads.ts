// Thread (Dr. Talk) rules shared by the server and the pages. Text lives in
// src/content/threads.ts.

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
  previewChars: 220,
} as const;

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

/** Only approved Ayurveda doctors post and reply; everyone signed in reads and likes. */
export function canWriteThreads(user: {
  userTypeKey: string;
  verificationStatus: string;
}): boolean {
  return (
    user.userTypeKey === "doctor" && user.verificationStatus === "approved"
  );
}

/** `id` opens the author's profile at /doctor-talk/people/[id] (verified doctors only). */
export type ThreadAuthor = { id: string; name: string; isDoctor: boolean };

export const profilePath = (userId: string) =>
  `/doctor-talk/people/${encodeURIComponent(userId)}`;

/** A person in a profile's followers or following list. */
export type PersonView = ThreadAuthor & { followedByMe: boolean };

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
  poll: PollView | null;
  /** Image ids in order; each is served by /api/thread-images/[id]. */
  images: number[];
  /** A link shared with the talk; its thumbnail is `images[0]` (when it has one). */
  link: { url: string; title: string | null; host: string } | null;
  /** Pinned to the top of Dr. Talk by an admin. */
  pinned: boolean;
  /** Pinned to the top of the author's profile by the author. */
  profilePinned: boolean;
};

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

/** How many talks one member may pin to their profile. */
export const profilePinLimit = 3;
