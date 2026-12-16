"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { guardNavigation } from "@/lib/unsaved-guard";

/** Wait this long after the last key before searching. */
const TYPING_DELAY_MS = 350;

/**
 * Put inside a GET filter form: picking an option in a select or ticking a
 * box applies the filters straight away, and typing in a search box applies
 * them shortly after the last key (the page updates in place, so the cursor
 * stays in the box). The button and Enter still work as before.
 */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onChange = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLSelectElement || (target instanceof HTMLInputElement && target.type === "checkbox")) {
        form.requestSubmit();
      }
    };

    const search = () => {
      const params = new URLSearchParams();
      for (const [name, value] of new FormData(form)) {
        // A new search starts on the first page, so `page` is left out.
        if (typeof value === "string" && value !== "" && name !== "page") params.set(name, value);
      }
      const query = params.toString();
      // Nothing changed (an arrow key, Tab...): don't reload the list.
      if (query === window.location.search.slice(1)) return;
      const base = form.getAttribute("action") || pathname;
      guardNavigation(() => router.replace(query ? `${base}?${query}` : base, { scroll: false }));
    };

    const onType = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || (target.type !== "search" && target.type !== "text")) return;
      clearTimeout(timer);
      timer = setTimeout(search, TYPING_DELAY_MS);
    };

    // Enter submits straight away, so there is nothing left to wait for.
    const onSubmit = () => clearTimeout(timer);

    form.addEventListener("change", onChange);
    // "input" fires for typing, paste, and phone keyboards (which often skip key events).
    form.addEventListener("input", onType);
    form.addEventListener("submit", onSubmit);
    return () => {
      clearTimeout(timer);
      form.removeEventListener("change", onChange);
      form.removeEventListener("input", onType);
      form.removeEventListener("submit", onSubmit);
    };
  }, [router, pathname]);
  return <span ref={ref} hidden />;
}
