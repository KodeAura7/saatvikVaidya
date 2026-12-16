"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Columns3 } from "lucide-react";
import { cn } from "@/lib/cn";

export type FilterOption = { value: string; label: string };

/** Changes one value in the address bar (dropping the page number) and reloads the list. */
function useUrlParam() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const setParam = (name: string, value: string | undefined) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    const query = next.toString();
    startTransition(() => {
      router.replace(`${window.location.pathname}${query ? `?${query}` : ""}`, {
        scroll: false,
      });
    });
  };
  return { setParam, pending };
}

const triggerBase =
  "inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const contentClass =
  "z-300 max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] min-w-48 overflow-y-auto rounded-lg border border-line bg-surface p-1.5 shadow-raised";
const itemClass =
  "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm text-ink outline-none data-[highlighted]:bg-brand-soft data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60";

function CheckItem({
  checked,
  onChange,
  disabled,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Menu.CheckboxItem
      checked={checked}
      disabled={disabled}
      onCheckedChange={onChange}
      // Keep the menu open so several values can be ticked in a row.
      onSelect={(event) => event.preventDefault()}
      className={itemClass}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-4.5 shrink-0 place-items-center rounded-[5px] border-2",
          checked
            ? "border-brand bg-brand text-white"
            : "border-muted bg-surface",
        )}
      >
        {checked && <Check className="size-3" strokeWidth={3.5} />}
      </span>
      {children}
    </Menu.CheckboxItem>
  );
}

/**
 * A filter dropdown where any number of values can be ticked. The picked
 * values live in the address as `name=a,b`; an empty pick means "All".
 */
export function MultiFilter({
  name,
  label,
  options,
  selected,
  allLabel,
}: {
  name: string;
  label: string;
  options: readonly FilterOption[];
  selected: readonly string[];
  allLabel: string;
}) {
  const { setParam, pending } = useUrlParam();
  const [picked, setPicked] = useState<string[]>([...selected]);
  const active = picked.length > 0;
  const toggle = (value: string, on: boolean) => {
    const next = on ? [...picked, value] : picked.filter((v) => v !== value);
    // Keep the menu's own order so the address stays the same for the same picks.
    const ordered = options.map((o) => o.value).filter((v) => next.includes(v));
    setPicked(ordered);
    setParam(name, ordered.join(",") || undefined);
  };
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={label}
        data-pending={pending || undefined}
        className={cn(
          triggerBase,
          active
            ? "border-brand bg-brand-soft text-brand"
            : "border-line bg-surface text-ink hover:border-brand",
        )}
      >
        <span className="text-muted">{label}:</span>
        <span>
          {!active
            ? allLabel
            : picked.length === 1
              ? (options.find((o) => o.value === picked[0])?.label ?? picked[0])
              : `${picked.length} selected`}
        </span>
        <ChevronDown aria-hidden className="size-4" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={6} className={contentClass}>
          {options.map((option) => (
            <CheckItem
              key={option.value}
              checked={picked.includes(option.value)}
              onChange={(on) => toggle(option.value, on)}
            >
              {option.label}
            </CheckItem>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * The "Columns" button above a table: a window of tick boxes, one per column.
 * Ticking one shows or hides it straight away. `locked` columns stay on.
 * The choice lives in the address as `cols=a,b` (or `cols=none`).
 */
export function ColumnsMenu({
  label,
  title,
  resetLabel,
  options,
  selected,
  defaults,
  locked = [],
}: {
  label: string;
  title: string;
  resetLabel: string;
  options: readonly FilterOption[];
  selected: readonly string[];
  defaults: readonly string[];
  locked?: readonly string[];
}) {
  const { setParam, pending } = useUrlParam();
  const [picked, setPicked] = useState<string[]>([...selected]);
  const save = (next: string[]) => {
    const ordered = options.map((o) => o.value).filter((v) => next.includes(v));
    setPicked(ordered);
    const isDefault =
      ordered.length === defaults.length &&
      defaults.every((d) => ordered.includes(d));
    setParam("cols", isDefault ? undefined : ordered.join(",") || "none");
  };
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        data-pending={pending || undefined}
        className={cn(
          triggerBase,
          "border-line bg-surface text-ink hover:border-brand",
        )}
      >
        <Columns3 aria-hidden className="size-4" />
        {label}
        <ChevronDown aria-hidden className="size-4" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className={contentClass}>
          <Menu.Label className="px-2.5 py-1.5 text-xs font-extrabold tracking-wide text-muted uppercase">
            {title}
          </Menu.Label>
          {options.map((option) => {
            const isLocked = locked.includes(option.value);
            return (
              <CheckItem
                key={option.value}
                checked={isLocked || picked.includes(option.value)}
                disabled={isLocked}
                onChange={(on) =>
                  save(
                    on
                      ? [...picked, option.value]
                      : picked.filter((v) => v !== option.value),
                  )
                }
              >
                {option.label}
              </CheckItem>
            );
          })}
          <Menu.Separator className="my-1.5 h-px bg-line" />
          <Menu.Item
            onSelect={(event) => {
              event.preventDefault();
              save([...defaults]);
            }}
            className={cn(itemClass, "font-bold text-brand")}
          >
            {resetLabel}
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** A single-choice select that changes the list at once (sort order, rows per page). */
export function UrlSelect({
  name,
  label,
  value,
  options,
  defaultValue,
}: {
  name: string;
  label: string;
  value: string;
  options: readonly FilterOption[];
  /** The value that needs no `name=` in the address. */
  defaultValue: string;
}) {
  const { setParam, pending } = useUrlParam();
  const [current, setCurrent] = useState(value);
  return (
    <label className="flex items-center gap-2 text-sm font-bold text-muted">
      {label}
      <select
        value={current}
        data-pending={pending || undefined}
        onChange={(event) => {
          setCurrent(event.target.value);
          setParam(
            name,
            event.target.value === defaultValue
              ? undefined
              : event.target.value,
          );
        }}
        className="h-10 cursor-pointer rounded-md border border-line bg-surface px-2.5 text-sm font-bold text-ink"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
