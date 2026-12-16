"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { V10Icon, type V10IconId } from "./v10-icons";
import { cn } from "@/lib/cn";
import { deskNav, shell, siteNav } from "@/content/shell";

export type HeaderSearchProps = {
  /** The admin's popular searches, shown under the sections while the field is empty. */
  popularSearches?: readonly string[];
  className?: string;
};

const icons: Record<string, V10IconId> = {
  "/doctor-talk": "talk",
  "/courses": "book",
  "/launch": "leaf",
  "/products": "bag",
  "/partner": "shield",
  "/feedback": "heart",
  "/coins": "coins",
  "/quiz": "star",
  "/orders": "truck",
  "/notifications": "alert",
  "/account": "user",
};

/** The sections the finder lists, in v10's order (Dr. Talk and Dr. Tool-style links solid green). */
const sections = [
  ...siteNav.map((link) => ({ href: link.href, label: link.label, green: link.tone === "brand" })),
  ...deskNav.filter((link) => !link.soon).map((link) => ({ href: link.href, label: link.label, green: false })),
  { href: "/notifications", label: shell.header.updatesShort, green: false },
  { href: "/account", label: "You", green: false },
];

/**
 * Header search in the client's v10 style: a field-looking button
 * (`.sx-search-trigger`, with the ⌘K hint) that opens the "Search Saatvik"
 * finder dialog (`.sx-finder`). The dialog's field filters the section list;
 * Enter searches the whole site at /search.
 */
export function HeaderSearch({ popularSearches = [], className }: HeaderSearchProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const fieldRef = useRef<HTMLInputElement>(null);
  const term = query.trim();
  const shown = term
    ? sections.filter((section) => section.label.toLowerCase().includes(term.toLowerCase()))
    : sections;

  // ⌘K / Ctrl+K opens the finder.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={cn("sx-search-trigger", className)}
          aria-label={shell.search.openSearch}
          aria-keyshortcuts="Meta+K Control+K"
        >
          <V10Icon id="search" />
          <span>{shell.search.placeholder}</span>
          <kbd aria-hidden>{shell.search.shortcutHint}</kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sx-finder-overlay" />
        <Dialog.Content
          className="sx-finder sx-finder-radix"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            // Start in the field, as v10 does, not on the close button.
            event.preventDefault();
            fieldRef.current?.focus();
          }}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <Dialog.Title asChild>
              <strong>{shell.search.dialogTitle}</strong>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label={shell.search.close}>
                ×
              </button>
            </Dialog.Close>
          </form>
          <label>
            <span>{shell.search.fieldLabel}</span>
            <input
              ref={fieldRef}
              type="search"
              name="q"
              role="searchbox"
              value={query}
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
              placeholder={shell.search.dialogPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && term) {
                  event.preventDefault();
                  router.push(`/search?q=${encodeURIComponent(term)}`);
                  close();
                }
              }}
            />
          </label>
          <div className="sx-results">
            {term && (
              <Link
                href={`/search?q=${encodeURIComponent(term)}`}
                className="sx-link sx-green"
                onClick={close}
              >
                <V10Icon id="search" />
                <span>{shell.search.searchSite(term)}</span>
              </Link>
            )}
            {shown.map((section) => (
              <Link
                key={section.href}
                href={section.href}
                onClick={close}
                className={cn("sx-link", section.green && !term && "sx-green")}
              >
                {icons[section.href] && <V10Icon id={icons[section.href]!} />}
                <span>{section.label}</span>
              </Link>
            ))}
            {term && shown.length === 0 && <p className="sx-finder-empty">{shell.search.noSection}</p>}
          </div>
          {!term && popularSearches.length > 0 && (
            <div className="sx-popular">
              <p id="sx-popular-title">{shell.search.popularTitle}</p>
              <ul aria-labelledby="sx-popular-title">
                {popularSearches.map((popular) => (
                  <li key={popular}>
                    <Link href={`/search?q=${encodeURIComponent(popular)}`} onClick={close}>
                      {popular}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
