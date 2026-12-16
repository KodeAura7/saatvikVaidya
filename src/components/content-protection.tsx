"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { share as copy } from "@/content/share";

/** Fields where people type: copy, paste and selecting stay allowed there. */
const editable = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest("input, textarea, select, [contenteditable='true']");

/**
 * Discourages copying text and taking screenshots on every page.
 *
 * A website cannot truly stop a screenshot (a phone's screenshot button or
 * another device's camera is outside the browser). What this does: it blocks
 * text selection, copy, cut, the right-click / long-press menu, dragging
 * pictures, saving or printing the page, and "Print Screen" (it clears the
 * clipboard and covers the page for a moment). Typing fields still work.
 */
export function ContentProtection() {
  const [covered, setCovered] = useState(false);
  // The admin portal keeps copy, select, save and print: staff need them.
  const isAdmin = usePathname().startsWith("/admin");

  useEffect(() => {
    if (isAdmin) return;
    const block = (event: Event) => {
      if (!editable(event.target)) event.preventDefault();
    };
    const events = ["copy", "cut", "contextmenu", "dragstart", "selectstart"] as const;
    events.forEach((name) => document.addEventListener(name, block));

    let timer: ReturnType<typeof setTimeout> | undefined;
    const cover = () => {
      setCovered(true);
      clearTimeout(timer);
      timer = setTimeout(() => setCovered(false), 1500);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "PrintScreen") {
        navigator.clipboard?.writeText("").catch(() => undefined);
        cover();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // Browser autofill fires key events with no `key` at all, so guard it.
      const key = event.key?.toLowerCase() ?? "";
      const meta = event.ctrlKey || event.metaKey;
      if (event.key === "PrintScreen") cover();
      if (meta && ["s", "p", "u"].includes(key) && !editable(event.target)) {
        event.preventDefault();
        if (key === "p") cover();
      }
      if (event.metaKey && event.shiftKey && ["3", "4", "5"].includes(key)) cover();
    };
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      events.forEach((name) => document.removeEventListener(name, block));
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("keydown", onKeyDown);
      clearTimeout(timer);
    };
  }, [isAdmin]);

  if (!covered || isAdmin) return null;
  return (
    <div role="alert" className="fixed inset-0 z-[1000] grid place-items-center bg-paper p-6 text-center">
      <div className="max-w-sm">
        <p className="text-h3 text-ink">{copy.protected.title}</p>
        <p className="mt-2 text-body text-muted">{copy.protected.text}</p>
      </div>
    </div>
  );
}
