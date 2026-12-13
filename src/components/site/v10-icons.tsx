import type { ReactElement } from "react";

/**
 * The client's v10 icon sprite (docs/mockup-v3), rendered once in the site
 * layout. Icons are used as `<V10Icon id="talk" />`, exactly as in v10.
 */
export function V10Sprite(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    >
      <symbol id="i-search" viewBox="0 0 24 24">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </symbol>
      <symbol id="i-user" viewBox="0 0 24 24">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c.8-4.2 3.5-6.4 8-6.4s7.2 2.2 8 6.4" />
      </symbol>
      <symbol id="i-home" viewBox="0 0 24 24">
        <path d="m3 11 9-8 9 8" />
        <path d="M5.5 10v10h13V10M9 20v-6h6v6" />
      </symbol>
      <symbol id="i-talk" viewBox="0 0 24 24">
        <path d="M4 5h16v11H9l-5 4V5Z" />
        <path d="M8 9h8M8 12h5" />
      </symbol>
      <symbol id="i-quiz" viewBox="0 0 24 24">
        <path d="M7 3h10v3h3v15H4V6h3V3Z" />
        <path d="M9 13c0-2 3-2 3-4 0-1-.8-1.5-2-1.5-1 0-1.8.4-2.4 1.2M10.5 17h.01" />
      </symbol>
      <symbol id="i-leaf" viewBox="0 0 24 24">
        <path d="M20 4C11 4 5 8 5 15c0 3 2 5 5 5 7 0 10-7 10-16Z" />
        <path d="M4 21c3-6 7-9 13-12" />
      </symbol>
      <symbol id="i-bag" viewBox="0 0 24 24">
        <path d="M5 8h14l-1 13H6L5 8Z" />
        <path d="M9 9V6a3 3 0 0 1 6 0v3" />
      </symbol>
      <symbol id="i-book" viewBox="0 0 24 24">
        <path d="M4 4h7a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4V4Z" />
        <path d="M20 4h-3a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h3V4Z" />
      </symbol>
      <symbol id="i-coins" viewBox="0 0 24 24">
        <ellipse cx="9" cy="6" rx="6" ry="3" />
        <path d="M3 6v4c0 1.7 2.7 3 6 3 1.1 0 2-.1 3-.4M3 10v4c0 1.7 2.7 3 6 3" />
        <ellipse cx="16" cy="15" rx="5" ry="2.5" />
        <path d="M11 15v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4" />
      </symbol>
      <symbol id="i-truck" viewBox="0 0 24 24">
        <path d="M3 5h11v12H3V5Zm11 5h4l3 4v3h-7v-7Z" />
        <circle cx="7" cy="18" r="2" />
        <circle cx="18" cy="18" r="2" />
      </symbol>
      <symbol id="i-star" viewBox="0 0 24 24">
        <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z" />
      </symbol>
      <symbol id="i-check" viewBox="0 0 24 24">
        <path d="m5 12 4 4L19 6" />
      </symbol>
      <symbol id="i-arrow" viewBox="0 0 24 24">
        <path d="M5 12h14M14 7l5 5-5 5" />
      </symbol>
      <symbol id="i-shield" viewBox="0 0 24 24">
        <path d="M12 3 5 6v5c0 5 2.8 8.3 7 10 4.2-1.7 7-5 7-10V6l-7-3Z" />
        <path d="m9 12 2 2 4-5" />
      </symbol>
      <symbol id="i-filter" viewBox="0 0 24 24">
        <path d="M4 6h16M7 12h10M10 18h4" />
      </symbol>
      <symbol id="i-heart" viewBox="0 0 24 24">
        <path d="M20.8 5.7c-1.7-1.8-4.5-1.8-6.3 0L12 8.2 9.5 5.7a4.4 4.4 0 0 0-6.3 6.2L12 21l8.8-9.1a4.4 4.4 0 0 0 0-6.2Z" />
      </symbol>
      <symbol id="i-alert" viewBox="0 0 24 24">
        <path d="M5 16c2-2 2-4 2-7a5 5 0 0 1 10 0c0 3 0 5 2 7l1 2H4l1-2Z" />
        <path d="M10 21h4" />
      </symbol>
      <symbol id="i-patient" viewBox="0 0 24 24">
        <rect x="4" y="5" width="16" height="16" rx="3" />
        <path d="M9 5V3h6v2M12 10v6m-3-3h6" />
      </symbol>
      <symbol id="i-clinic" viewBox="0 0 24 24">
        <path d="M3 5v4a5 5 0 0 0 10 0V5m-10 0h2m8 0h-2m-3 9v1a5 5 0 0 0 10 0v-2" />
        <circle cx="18" cy="10" r="3" />
      </symbol>
    </svg>
  );
}

export type V10IconId =
  | "search"
  | "user"
  | "home"
  | "talk"
  | "quiz"
  | "leaf"
  | "bag"
  | "book"
  | "coins"
  | "truck"
  | "star"
  | "check"
  | "arrow"
  | "shield"
  | "filter"
  | "heart"
  | "alert"
  | "patient"
  | "clinic";

/** One v10 sprite icon; size and stroke come from the v10 stylesheet. */
export function V10Icon({ id }: { id: V10IconId }): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <use href={`#i-${id}`} />
    </svg>
  );
}
