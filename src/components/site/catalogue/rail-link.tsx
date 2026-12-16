import type { ReactNode } from "react";
import Link from "next/link";

// The category icons of the v10 rail (same marks as Build Your Brand).
const formMarks: Record<string, ReactNode> = {
  liquids: (
    <>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M9 6v3l-3 4v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6l-3-4V6" />
      <path d="M7 15h10" />
    </>
  ),
  powder: (
    <>
      <path d="M3 13h18c-.7 4.7-3.5 7-9 7s-8.3-2.3-9-7Z" />
      <path d="m5 13 5-6 3 3 2-2 4 5" />
    </>
  ),
  oil: (
    <>
      <path d="M12 2S5.5 10 5.5 15a6.5 6.5 0 1 0 13 0C18.5 10 12 2 12 2Z" />
      <path d="M9 15c0 2 1 3 3 3" />
    </>
  ),
  paste: (
    <>
      <rect x="5" y="6" width="14" height="4" rx="1.5" />
      <rect x="6" y="10" width="12" height="11" rx="2" />
      <path d="M9 15h6" />
    </>
  ),
  care: (
    <>
      <rect x="7" y="8" width="10" height="13" rx="2" />
      <path d="M10 8V5h4v3m-2-3V3h6" />
      <path d="M10 14h4" />
    </>
  ),
  other: (
    <>
      <path d="m3 8 9-5 9 5v9l-9 5-9-5Z" />
      <path d="m3 8 9 5 9-5m-9 5v9" />
    </>
  ),
  sets: (
    <>
      <rect x="3" y="5" width="12" height="14" rx="2" />
      <path d="M15 9h5l1 2v8h-6M6 9h6m-6 3h4" />
    </>
  ),
  tea: (
    <>
      <path d="M3 9h15v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Z" />
      <path d="M18 10h1a3 3 0 0 1 0 6h-2M7 6c2-2 0-2 2-4m3 4c2-2 0-2 2-4" />
    </>
  ),
};

/** One category in the rail (`.svs-railbtn`): coloured icon, name and count. */
export function RailLink({
  href,
  label,
  current,
  tone,
  count,
}: {
  href: string;
  label: string;
  current: boolean;
  tone: string;
  count?: number;
}) {
  return (
    <Link href={href} className="svs-railbtn sv-side-item" aria-current={current ? "true" : undefined}>
      <span className="sv-side-icon" data-side-tone={tone} aria-hidden>
        <svg className="ac-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {tone === "all" ? (
            <>
              <rect x="3" y="3" width="7" height="7" rx="1.8" />
              <rect x="14" y="3" width="7" height="7" rx="1.8" />
              <rect x="3" y="14" width="7" height="7" rx="1.8" />
              <rect x="14" y="14" width="7" height="7" rx="1.8" />
            </>
          ) : tone in formMarks ? (
            formMarks[tone]
          ) : (
            <>
              <path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z" />
              <path d="m8.3 8.3 7.4 7.4" />
            </>
          )}
        </svg>
      </span>
      <span className="sv-side-label">{label}</span>
      {count !== undefined && <small className="sv-side-count">{count}</small>}
    </Link>
  );
}
