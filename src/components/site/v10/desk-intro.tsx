import type { ReactNode } from "react";

/**
 * The client's v10 page intro (`.sx-desk-intro`): eyebrow, serif title and a
 * line of text on the warm gradient band. Used by the "desk" pages.
 */
export function DeskIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="sx-desk-intro">
      <div className="sx-wrap">
        <span className="sx-eyebrow">{eyebrow}</span>
        <h1 className="sx-desk-title">{title}</h1>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
