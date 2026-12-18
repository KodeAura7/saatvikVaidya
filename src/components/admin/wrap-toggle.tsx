"use client";

import { useEffect, useState } from "react";
import { WrapText } from "lucide-react";
import { adminBulk } from "@/content/admin-bulk";
import { cn } from "@/lib/cn";

const KEY = "admin.tableWrap";
const text = adminBulk.wrap;

/**
 * A switch for the tables marked `data-wrap-table`: text wraps (default) or
 * stays on one line, cut short with "…" (the full text is in the tooltip).
 * Remembered in this browser; tables on phones always wrap.
 */
export function WrapToggle() {
  const [wrap, setWrap] = useState(true);

  useEffect(() => {
    // After mount, so the server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved choice once
    setWrap(window.localStorage.getItem(KEY) !== "off");
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (wrap) delete root.dataset.tableWrap;
    else root.dataset.tableWrap = "off";
    if (wrap) return;
    // One line per cell: give each cut-short cell its full text as a tooltip.
    const label = () => {
      document.querySelectorAll<HTMLElement>("[data-wrap-table] td").forEach((cell) => {
        const full = cell.textContent?.trim() ?? "";
        if (full.length > 24 && !cell.title) cell.title = full;
      });
    };
    label();
    const watch = new MutationObserver(label);
    document.querySelectorAll("[data-wrap-table]").forEach((table) => watch.observe(table, { childList: true, subtree: true }));
    return () => watch.disconnect();
  }, [wrap]);

  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[13px] font-bold text-ink md:min-h-9">
      <input
        type="checkbox"
        role="switch"
        checked={wrap}
        aria-label={text.label}
        onChange={(event) => {
          setWrap(event.target.checked);
          if (event.target.checked) window.localStorage.removeItem(KEY);
          else window.localStorage.setItem(KEY, "off");
        }}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "relative h-5 w-9 rounded-full border border-line-strong transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand",
          wrap ? "bg-brand" : "bg-surface-alt",
        )}
      >
        <span className={cn("absolute top-0.5 size-3.5 rounded-full bg-white shadow transition-all", wrap ? "left-4.5" : "left-0.5")} />
      </span>
      <WrapText aria-hidden className="size-4 text-muted" />
      {text.label}
    </label>
  );
}
