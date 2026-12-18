"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const KEY = "admin.listFilters";
/** Parameters that are not filters: a one-time message, or a pointer to one record. */
const NOT_FILTERS = new Set(["notice", "blocked", "error", "product", "tab", "token", "created"]);
/** Detail and form pages (an id in the address, or new/edit) keep nothing. */
const isList = (pathname: string) =>
  !/\/(\d+|new|edit|import|invite)(\/|$)/.test(pathname) && pathname.split("/").length <= 5;

type Saved = Record<string, string>;
const read = (): Saved => {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Saved) : {};
  } catch {
    return {};
  }
};
const write = (saved: Saved) => {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* blocked: filters just aren't remembered */
  }
};
const split = (params: URLSearchParams) => {
  const filters = new URLSearchParams();
  const rest = new URLSearchParams();
  for (const [name, value] of params) (NOT_FILTERS.has(name) ? rest : filters).append(name, value);
  return { filters, rest };
};

/**
 * Keeps an admin list's filters while the admin works in it: opening a record,
 * saving or deleting one (the page they come back to has no filters in its
 * address) puts the filters back. They are dropped when the admin clears them,
 * clicks the list's own menu item again, or reloads the page.
 */
function Remember() {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const text = params.toString();
  const lastPath = useRef<string | null>(null);

  // A reload starts clean; a click on the menu item of the list you are on does too.
  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type === "reload") window.sessionStorage.removeItem(KEY);
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("[data-admin-nav] a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const saved = read();
      delete saved[new URL(link.href, window.location.href).pathname];
      write(saved);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    const arrived = lastPath.current !== pathname;
    lastPath.current = pathname;
    if (!isList(pathname)) return;
    const { filters, rest } = split(new URLSearchParams(text));
    const saved = read();
    if (filters.size > 0) {
      saved[pathname] = filters.toString();
      write(saved);
    } else if (arrived && saved[pathname]) {
      // Back on the list without its filters: put them back (a message such as "deleted" stays).
      const next = new URLSearchParams(saved[pathname]);
      for (const [name, value] of rest) next.append(name, value);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    } else if (saved[pathname]) {
      // The admin cleared the filters on this page.
      delete saved[pathname];
      write(saved);
    }
  }, [pathname, text, router]);

  return null;
}

export function RememberFilters() {
  return (
    <Suspense fallback={null}>
      <Remember />
    </Suspense>
  );
}
