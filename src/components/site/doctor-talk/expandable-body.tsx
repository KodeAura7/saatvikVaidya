"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { threads as copy } from "@/content/threads";

/**
 * A talk's details in the feed: cut to two lines, with "View more" opening
 * the rest right here (no separate page) and "View less" closing it again.
 * The full text is already on the page, so nothing is loaded on the tap.
 */
export function ExpandableBody({
  id,
  title,
  long,
  children,
}: {
  id: number;
  title: string;
  /** A first guess (before the page measures) at whether the two-line cut hides text. */
  long: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(long);
  const body = useRef<HTMLParagraphElement>(null);
  const bodyId = `thread-body-${id}`;
  // Show the button only when the cut really hides text at this width.
  useEffect(() => {
    const element = body.current;
    if (!element || open) return;
    const measure = () => setClipped(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);
  return (
    <div className={open ? "ds-excerpt ds-open" : "ds-excerpt"}>
      <p ref={body} id={bodyId} className={open ? "ds-body" : "ds-body ds-clamp"}>
        {children}
      </p>
      {(clipped || open) && (
        <button
          type="button"
          className="ds-read"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? copy.viewLess : copy.viewMore}
          <span className="sr-only">: {title}</span>
        </button>
      )}
    </div>
  );
}
