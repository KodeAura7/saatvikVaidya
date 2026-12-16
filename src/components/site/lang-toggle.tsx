"use client";

import { useSyncExternalStore } from "react";
import { readLang, writeLang, type Lang } from "@/lib/lang";
import { shell } from "@/content/shell";

/**
 * The "हिंदी" / "English" button in the header (v10 `.sx-lang`). It saves the
 * choice in a cookie and reloads, so every page, server or client, starts in
 * that language. `HindiLayer` does the translating.
 */
export function LangToggle({ hero = false }: { /** The pill in a page banner (Top Brands, Build Your Brand) instead of the header button. */ hero?: boolean }) {
  // The cookie is the source of truth; the server always renders English first.
  const lang = useSyncExternalStore<Lang>(
    () => () => {},
    () => readLang(document.cookie),
    () => "en",
  );
  const next: Lang = lang === "hi" ? "en" : "hi";
  return (
    <button
      type="button"
      className={hero ? "svs-lang" : "sx-lang"}
      lang={next}
      aria-label={next === "hi" ? shell.nav.hindiLabel : shell.nav.englishLabel}
      onClick={() => {
        writeLang(next);
        window.location.reload();
      }}
    >
      {next === "hi" ? (hero ? shell.nav.hindiHero : shell.nav.hindi) : shell.nav.english}
    </button>
  );
}
