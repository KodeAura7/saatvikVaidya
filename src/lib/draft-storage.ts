// Unsent drafts (a Dr. Talk post or reply being written) kept in
// sessionStorage, so a sign-in round trip (an expired session, or a visitor
// who signs in to post) doesn't lose the text.
//
// Safe by design: text only (never files, tokens or personal details beyond
// what the user typed), this tab only (sessionStorage), limited in length and
// age, and every storage error is swallowed (private mode, quota). The pure
// functions take the storage as an argument so they are tested without a
// browser.

/** The part of Storage these helpers use. */
export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "sv:draft:v1:";
/** A draft older than this is dropped (a day). */
export const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** Longest draft kept; longer text is cut. */
export const DRAFT_MAX_CHARS = 20_000;

/** Draft keys are short, fixed names such as "talk-new" or "talk-reply:12". */
const keyPattern = /^[a-z0-9:_-]{1,60}$/i;

const storageKey = (key: string) => (keyPattern.test(key) ? PREFIX + key : null);

/** The browser's sessionStorage, or null when it is unavailable. */
export function browserDraftStorage(): DraftStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Keeps `text` as the draft for `key`; blank text removes the draft. */
export function saveDraft(
  storage: DraftStorage | null,
  key: string,
  text: string,
  now: number = Date.now(),
): void {
  const k = storageKey(key);
  if (!storage || !k) return;
  try {
    if (text.trim() === "") storage.removeItem(k);
    else storage.setItem(k, JSON.stringify({ t: now, text: text.slice(0, DRAFT_MAX_CHARS) }));
  } catch {
    // Storage full or blocked: the draft just isn't kept.
  }
}

/** The saved draft for `key`, or "" if there is none, it expired or it is damaged. */
export function loadDraft(
  storage: DraftStorage | null,
  key: string,
  now: number = Date.now(),
): string {
  const k = storageKey(key);
  if (!storage || !k) return "";
  try {
    const raw = storage.getItem(k);
    if (!raw) return "";
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return "";
    const { t, text } = data as { t?: unknown; text?: unknown };
    if (typeof t !== "number" || typeof text !== "string") return "";
    if (now - t > DRAFT_MAX_AGE_MS || t > now + 60_000) {
      storage.removeItem(k);
      return "";
    }
    return text.slice(0, DRAFT_MAX_CHARS);
  } catch {
    return "";
  }
}

/** Forgets the draft for `key` (after it is sent). */
export function clearDraft(storage: DraftStorage | null, key: string): void {
  const k = storageKey(key);
  if (!storage || !k) return;
  try {
    storage.removeItem(k);
  } catch {
    // Nothing to clean up.
  }
}
