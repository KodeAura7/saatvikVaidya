"use client";

import { useEffect } from "react";

// Returning from a post puts the member back where they were in the feed: the
// address already holds the tab, search and filters, so what is added here is
// the scroll position and how many "Load more" pages were open. The note is
// kept in this tab's sessionStorage, is used once, and expires after 30 minutes.

const storageKey = "talk-feed-return";
const maxAgeMs = 30 * 60 * 1000;

type Note = { url: string; y: number; pages: number; at: number };

const here = () => `${window.location.pathname}${window.location.search}`;

function readNote(): Note | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const note = JSON.parse(raw) as Partial<Note>;
    if (
      typeof note.url === "string" &&
      typeof note.y === "number" &&
      typeof note.pages === "number" &&
      typeof note.at === "number" &&
      Date.now() - note.at < maxAgeMs
    ) {
      return note as Note;
    }
  } catch {
    // Storage is blocked or the note is damaged: just start at the top.
  }
  return null;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Opens the "Load more" pages the member had open, then scrolls to where they were. */
async function restore(note: Note, cancelled: () => boolean) {
  for (let page = 0; page < Math.min(note.pages, 10); page++) {
    let button: HTMLElement | null = null;
    for (let tries = 0; tries < 40 && !button && !cancelled(); tries++) {
      button = document.querySelector<HTMLElement>("[data-load-more]");
      if (!button) await wait(100);
    }
    if (!button || cancelled()) break;
    button.click();
    // The button is replaced by the new cards; wait for it to go.
    for (let tries = 0; tries < 60 && button.isConnected && !cancelled(); tries++) await wait(100);
  }
  if (!cancelled()) window.scrollTo({ top: note.y, behavior: "instant" });
}

/** Mount once inside the feed. Renders nothing. */
export function FeedMemory() {
  useEffect(() => {
    let stopped = false;
    let pages = 0;
    const note = readNote();
    if (note && note.url === here()) {
      window.sessionStorage.removeItem(storageKey);
      void restore(note, () => stopped);
    }
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-load-more]")) pages += 1;
      const link = target?.closest("a[href]");
      const href = link?.getAttribute("href") ?? "";
      // Leaving for a post or a profile (not a tab, a filter or a page of the feed).
      if (/^\/doctor-talk\/[^?]/.test(href) && event.button === 0) {
        try {
          const saved: Note = { url: here(), y: window.scrollY, pages, at: Date.now() };
          window.sessionStorage.setItem(storageKey, JSON.stringify(saved));
        } catch {
          // Nothing to remember; the member starts at the top.
        }
      }
    };
    document.addEventListener("click", onClick, true);
    return () => {
      stopped = true;
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}
