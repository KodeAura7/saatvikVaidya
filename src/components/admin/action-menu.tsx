"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export type ActionMenuItem = {
  href: string;
  label: string;
  icon?: ReactNode;
  /** A file download: a plain link, and unsaved edits on the page are kept. */
  download?: boolean;
};

/**
 * One button that opens a small menu of links (Import, Export...). Opens on
 * click or tap, on hover with a mouse, and from the keyboard (Enter, Space or
 * the down arrow); arrow keys move, Escape closes.
 */
export function ActionMenu({
  label,
  icon,
  items,
  className,
}: {
  label: string;
  icon?: ReactNode;
  items: ActionMenuItem[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  // Opened by hovering: the click that follows keeps it open instead of closing it.
  const byHover = useRef(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const focusItem = (index: number) => {
    const links = root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    if (!links || links.length === 0) return;
    links[(index + links.length) % links.length]?.focus();
  };
  const current = () =>
    Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []).indexOf(
      document.activeElement as HTMLElement,
    );

  return (
    <div
      ref={root}
      className="relative"
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        if (!open) byHover.current = true;
        setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse") return;
        closeTimer.current = window.setTimeout(() => {
          byHover.current = false;
          setOpen(false);
        }, 150);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          root.current?.querySelector<HTMLElement>("button")?.focus();
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          if (!open) setOpen(true);
          window.setTimeout(() => focusItem(current() + 1), 0);
        } else if (event.key === "ArrowUp" && open) {
          event.preventDefault();
          focusItem(current() - 1);
        }
      }}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          if (byHover.current) byHover.current = false;
          else setOpen((value) => !value);
        }}
        className={cn(buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-9" }), className)}
      >
        {icon}
        {label}
        <ChevronDown aria-hidden className={cn("size-4 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute top-full right-0 z-50 mt-1 min-w-60 overflow-hidden rounded-lg border border-line-strong bg-surface p-1 shadow-card max-sm:left-0 max-sm:right-auto"
        >
          {items.map((item) => {
            const classes =
              "flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm font-bold whitespace-nowrap text-ink hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-none md:min-h-10";
            const inner = (
              <>
                {item.icon && <span aria-hidden className="text-brand">{item.icon}</span>}
                {item.label}
              </>
            );
            return item.download ? (
              <a key={item.href} role="menuitem" href={item.href} data-keep-edits className={classes} onClick={() => setOpen(false)}>
                {inner}
              </a>
            ) : (
              <Link key={item.href + item.label} role="menuitem" href={item.href} className={classes} onClick={() => setOpen(false)}>
                {inner}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
