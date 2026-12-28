import { sitePathSchema } from "@/server/content/home-schema";

// Auth-related URLs shared by the proxy, the session helpers and (from A6)
// the sign-in UI.

/** Better Auth's cookie prefix (session cookie: "sv.session_token"). */
export const authCookiePrefix = "sv";

/** Paths that need a signed-in user (checked in src/proxy.ts). */
export const protectedPathPrefixes = [
  "/account",
  "/checkout",
  "/orders",
  "/notifications",
  "/admin",
  "/doctor",
] as const;

/**
 * Where to send a signed-out visitor: the homepage with the sign-in modal
 * open (A6 opens it for `?auth=sign-in`) and where to go back to afterwards.
 */
export function signInPath(next?: string): string {
  const params = new URLSearchParams({ auth: "sign-in" });
  const safeNext = safeNextPath(next);
  if (safeNext) params.set("next", safeNext);
  return `/?${params.toString()}`;
}

/** Like `signInPath`, but the modal opens on "Create account". */
export function signUpPath(next?: string): string {
  const params = new URLSearchParams({ auth: "sign-up" });
  const safeNext = safeNextPath(next);
  if (safeNext) params.set("next", safeNext);
  return `/?${params.toString()}`;
}

/** `next` if it's a path on this site, otherwise null (no open redirects). */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  return sitePathSchema.safeParse(next).success ? next : null;
}

/**
 * The page a verification link lands on. `next` (a site path, if any) is where
 * its "Continue" button goes. Better Auth adds `?error=...` when the link is
 * expired or invalid.
 */
export function emailVerifiedPath(next?: string | null): string {
  const safeNext = safeNextPath(next);
  return safeNext
    ? `/email-verified?${new URLSearchParams({ next: safeNext }).toString()}`
    : "/email-verified";
}
