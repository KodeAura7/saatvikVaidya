"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

// Click a column heading to sort the rows on screen (click again to reverse).
// Works on whatever the server rendered, so every admin table gets it. Only the
// rows on the current page are sorted. Rows with a merged cell (empty-state
// rows) and headings with no text (action columns) are left alone.

const cellText = (cell: Element | undefined) =>
  (cell?.textContent ?? "").replace(/\s+/g, " ").trim();

function compare(a: string, b: string): number {
  const num = (s: string) => {
    const t = s.replace(/[₹,\s%]/g, "");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
  };
  const na = num(a);
  const nb = num(b);
  if (na !== null && nb !== null) return na - nb;
  const da = Date.parse(a);
  const db = Date.parse(b);
  if (
    /\d{4}|\d{1,2}[\s/-]\w{3}/.test(a) &&
    !Number.isNaN(da) &&
    !Number.isNaN(db)
  )
    return da - db;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export function TableSorter({
  className,
  disabled = false,
  wrapTable = false,
  children,
}: {
  className?: string;
  disabled?: boolean;
  /** Marks the table for the "Wrap text" switch. */
  wrapTable?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    const table = root?.querySelector("table");
    if (disabled || !root || !table) return;
    const heads = Array.from(
      table.querySelectorAll<HTMLTableCellElement>("thead th"),
    ).filter((th) => cellText(th) !== "" && !th.querySelector("a, input"));

    const sortBy = (th: HTMLTableCellElement) => {
      const tbody = table.querySelector("tbody");
      if (!tbody) return;
      const index = (
        th.parentElement ? Array.from(th.parentElement.children) : []
      ).indexOf(th);
      const dir = th.getAttribute("aria-sort") === "ascending" ? -1 : 1;
      table
        .querySelectorAll("thead th")
        .forEach((h) => h.removeAttribute("aria-sort"));
      th.setAttribute("aria-sort", dir === 1 ? "ascending" : "descending");
      const rows = Array.from(tbody.children).filter(
        (r) => !r.querySelector("td[colspan]"),
      );
      const sorted = rows
        .map((row, i) => ({ row, i, text: cellText(row.children[index]) }))
        .sort((x, y) => compare(x.text, y.text) * dir || x.i - y.i);
      sorted.forEach(({ row }) => tbody.appendChild(row));
    };

    const cleanups = heads.map((th) => {
      th.tabIndex = 0;
      const click = () => sortBy(th);
      const key = (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          sortBy(th);
        }
      };
      th.addEventListener("click", click);
      th.addEventListener("keydown", key);
      return () => {
        th.removeEventListener("click", click);
        th.removeEventListener("keydown", key);
      };
    });
    return () => cleanups.forEach((fn) => fn());
  }, [disabled]);

  return (
    <div
      ref={ref}
      data-wrap-table={wrapTable ? "" : undefined}
      className={cn(
        !disabled &&
          "[&_thead_th]:cursor-pointer [&_thead_th]:select-none [&_thead_th:hover]:text-brand [&_thead_th[aria-sort=ascending]]:after:content-['_▲'] [&_thead_th[aria-sort=descending]]:after:content-['_▼'] [&_thead_th[aria-sort]]:text-brand",
        className,
      )}
    >
      {children}
    </div>
  );
}
