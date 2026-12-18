"use client";

import { useEffect, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

/** Pages whose filters, sort, search and pack/brand links update the list in place. */
const LIVE_PATHS = new Set(["/products", "/launch"]);

/**
 * Makes the filter bars of the shop and Build Your Brand lists work without
 * reloading the page: a filter link or form (search, sort, care area...)
 * inside the page body fetches the new list and swaps it in, keeping the
 * scroll position, instead of a full browser navigation. The URL still holds
 * the filters, so back, refresh and shared links keep working. Without
 * JavaScript the same links and forms still work as before.
 */
export function LiveFilters() {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const live = LIVE_PATHS.has(pathname);

  useEffect(() => {
    if (pending) document.documentElement.dataset.livePending = "";
    else delete document.documentElement.dataset.livePending;
    return () => {
      delete document.documentElement.dataset.livePending;
    };
  }, [pending]);

  useEffect(() => {
    if (!live) return;
    const inBody = (element: Element | null) =>
      !!element?.closest("main") && !element.closest("header, footer, [data-no-live]");
    const open = (url: URL) => {
      const here = window.location.pathname + window.location.search;
      const next = url.pathname + url.search;
      if (next === here) return;
      startTransition(() => router.push(next, { scroll: false }));
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || !inBody(link)) return;
      if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== pathname) return;
      if (url.hash && url.pathname + url.search === window.location.pathname + window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      open(url);
    };

    const onSubmit = (event: SubmitEvent) => {
      const form = event.target as HTMLFormElement | null;
      if (!form || event.defaultPrevented || form.method.toLowerCase() !== "get" || !inBody(form)) return;
      const url = new URL(form.action, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== pathname) return;
      event.preventDefault();
      event.stopPropagation();
      const data = new FormData(form);
      const submitter = event.submitter as (HTMLButtonElement | HTMLInputElement) | null;
      if (submitter?.name) data.append(submitter.name, submitter.value);
      const query = new URLSearchParams();
      for (const [name, value] of data) {
        // Blank choices mean "no filter"; files never belong in a filter.
        if (typeof value === "string" && value.trim() !== "") query.append(name, value);
      }
      url.search = query.toString();
      open(url);
    };

    // Capture phase: runs before the framework's own link handling.
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, [live, pathname, router]);

  return null;
}
