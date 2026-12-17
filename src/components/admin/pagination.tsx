import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";
import { listHref } from "@/lib/admin-sort";
import { cn } from "@/lib/cn";

/** Page numbers to show: first, last, and the ones around the current page, with "…" for gaps. */
export function pageWindow(page: number, pageCount: number): (number | "gap")[] {
  const wanted = new Set([1, pageCount, page - 1, page, page + 1]);
  const numbers = [...wanted].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  numbers.forEach((n, i) => {
    const before = numbers[i - 1];
    if (before !== undefined && n - before === 2) out.push(before + 1);
    else if (before !== undefined && n - before > 2) out.push("gap");
    out.push(n);
  });
  return out;
}

/** Previous / next links and page numbers (to jump to any page) that keep the current filters. */
export function Pagination({
  basePath,
  params,
  page,
  pageCount,
  pageParam = "page",
  hash,
}: {
  basePath: string;
  /** Current query values (filters), without `page`. */
  params: Record<string, string | undefined>;
  page: number;
  pageCount: number;
  /** Query name of the page number, for a page with two paged lists. */
  pageParam?: string;
  /** Section to scroll back to. */
  hash?: string;
}) {
  if (pageCount <= 1) return null;
  const href = (target: number) =>
    listHref(basePath, { ...params, [pageParam]: target > 1 ? String(target) : undefined }, hash);
  const linkClass = buttonClasses({ variant: "secondary", size: "sm" });
  return (
    <nav
      aria-label={copy.common.pages}
      className="mt-6 flex flex-wrap items-center justify-between gap-3"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} className={linkClass}>
          <ChevronLeft aria-hidden className="size-4" />
          <span className="max-sm:sr-only">{copy.common.previous}</span>
        </Link>
      ) : (
        <span className="max-sm:hidden sm:w-30" />
      )}
      <ol className="order-last flex w-full flex-wrap items-center justify-center gap-1.5 sm:order-none sm:w-auto">
        {pageWindow(page, pageCount).map((item, index) =>
          item === "gap" ? (
            <li key={`gap-${index}`} aria-hidden className="px-1 text-muted">
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                href={href(item)}
                aria-label={copy.common.goToPage(item)}
                aria-current={item === page ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-3 text-small font-bold",
                  item === page
                    ? "border-brand bg-brand text-white"
                    : "border-line-strong bg-white/70 text-brand hover:border-brand hover:bg-surface",
                )}
              >
                {item}
              </Link>
            </li>
          ),
        )}
      </ol>
      {page < pageCount ? (
        <Link href={href(page + 1)} className={linkClass}>
          <span className="max-sm:sr-only">{copy.common.next}</span>
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      ) : (
        <span className="max-sm:hidden sm:w-30" />
      )}
    </nav>
  );
}
