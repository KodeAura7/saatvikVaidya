import type { ReactElement } from "react";

/** Path data for the small line icons the v10 Patient Orders and Dr. Tool pages use. */
const paths = {
  box: "m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10m-5-16 9 4",
  doc: "M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6",
  leaf: "M4 19C2 7 12 3 21 3c0 9-5 17-13 15M3 21l12-12",
  rupee: "M8 7h8M8 11h8m-8 0c4 0 6 2 6 4s-2 4-6 4l7 0M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18",
  truck: "M2 5h12v12H2zm12 4h4l4 5v3h-8M6 19a1.5 1.5 0 1 0 0 .01M18 19a1.5 1.5 0 1 0 0 .01",
  check: "m4 12 5 5 11-11",
  video: "M3 6h12v12H3zm12 4 6-3v10l-6-3",
  clinic: "M3 21h18M5 21V6h4V3h6v3h4v15M9 12h6m-3-3v6",
  bed: "M3 19V6m0 9h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6M7 12a1.5 1.5 0 1 0 0 .01",
  pill: "M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0ZM8.3 8.3l7.4 7.4",
  calendar: "M4 5h16v15H4zM4 10h16M8 3v4m8-4v4",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5v5l3 2",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6",
  chat: "M4 5h16v11H9l-5 4z",
} as const;

export type LineIconId = keyof typeof paths;

export function LineIcon({ id }: { id: LineIconId }): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[id]} />
    </svg>
  );
}
