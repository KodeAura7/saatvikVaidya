"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { buttonClasses } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";
import { cn } from "@/lib/cn";

/**
 * A "Filters" button that opens the list's filter fields in a window, so only
 * the search box takes room on the page. The fields keep their own `name`s;
 * Apply builds the list's address from them, keeping the values named in
 * `keep` (the search text) from the address bar. Rows per page and sorting can
 * live in here too.
 */
export function FilterPopover({
  basePath,
  keep = ["q"],
  activeCount,
  children,
  className,
}: {
  /** The list's address without a query string. */
  basePath: string;
  /** Query values carried over from the address bar when applying or resetting. */
  keep?: string[];
  /** How many filters are set now (shown on the button). */
  activeCount: number;
  /** The filter fields: selects or inputs with a `name`. */
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function go(values: FormData | null) {
    const current = new URLSearchParams(window.location.search);
    const next = new URLSearchParams();
    for (const name of keep) {
      const value = current.get(name);
      if (value) next.set(name, value);
    }
    if (values) {
      // A field that appears more than once (a group of checkboxes) becomes one
      // comma-separated value.
      for (const [name, value] of values) {
        if (typeof value !== "string" || value === "") continue;
        const before = next.get(name);
        next.set(name, before ? `${before},${value}` : value);
      }
    }
    const query = next.toString();
    router.push(query ? `${basePath}?${query}` : basePath, { scroll: false });
    setOpen(false);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    go(new FormData(event.currentTarget));
  }

  return (
    <Modal open={open} onOpenChange={setOpen}>
      <ModalTrigger
        className={cn(buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-10" }), className)}
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        {copy.common.filters}
        {activeCount > 0 && (
          <span className="grid min-w-5 place-items-center rounded-sm bg-brand px-1 text-xs font-extrabold text-white">
            {activeCount}
          </span>
        )}
      </ModalTrigger>
      <ModalContent title={copy.common.filters}>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">{children}</div>
          <div className="flex flex-wrap gap-3 max-sm:*:w-full">
            <Button type="submit">{copy.common.filter}</Button>
            <Button type="button" variant="secondary" onClick={() => go(null)}>
              {copy.common.resetFilters}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
