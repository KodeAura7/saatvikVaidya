import { resolveIcon } from "@/lib/category-icons";
import Link from "next/link";

/** One category in the rail (`.svs-railbtn`): coloured icon, name and count. */
export function RailLink({
  href,
  label,
  current,
  tone,
  icon,
  count,
}: {
  href: string;
  label: string;
  current: boolean;
  /** "all" for the All row, else the category key. */
  tone: string;
  /** The category's saved icon (a built-in key or an uploaded image). */
  icon?: string | null;
  count?: number;
}) {
  const mark = tone === "all" ? null : resolveIcon(icon, tone);
  return (
    <Link href={href} className="svs-railbtn sv-side-item" aria-current={current ? "true" : undefined}>
      <span className="sv-side-icon" data-side-tone={mark ? mark.tone : "all"} aria-hidden>
        {mark?.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- an admin-uploaded data URL
          <img src={mark.image} alt="" className="sv-side-img" />
        ) : (
          <svg className="ac-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            {mark ? (
              mark.mark
            ) : (
              <>
                <rect x="3" y="3" width="7" height="7" rx="1.8" />
                <rect x="14" y="3" width="7" height="7" rx="1.8" />
                <rect x="3" y="14" width="7" height="7" rx="1.8" />
                <rect x="14" y="14" width="7" height="7" rx="1.8" />
              </>
            )}
          </svg>
        )}
      </span>
      <span className="sv-side-label">{label}</span>
      {count !== undefined && <small className="sv-side-count">{count}</small>}
    </Link>
  );
}
