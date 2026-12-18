"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ArrowDown, ArrowUp, Check, ChevronDown, Columns3 } from "lucide-react";
import { cn } from "@/lib/cn";
import { guardNavigation } from "@/lib/unsaved-guard";

export type FilterOption = { value: string; label: string };

/** Changes one value in the address bar (dropping the page number) and reloads the list. */
function useUrlParam() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const setParams = (values: Record<string, string | undefined>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    next.delete("page");
    const query = next.toString();
    const target = `${window.location.pathname}${query ? `?${query}` : ""}`;
    guardNavigation(() =>
      startTransition(() => {
        router.replace(target, { scroll: false });
      }),
    );
  };
  const setParam = (name: string, value: string | undefined) =>
    setParams({ [name]: value });
  return { setParam, setParams, pending };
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
 * The same dropdown for a screen that filters on the page (nothing is reloaded):
 * the picks are held by the caller through `value` and `onChange`.
 */
export function MultiSelectFilter({
  label,
  options,
  value,
  onChange,
  allLabel,
  className,
}: {
  label: string;
  options: readonly FilterOption[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  allLabel: string;
  className?: string;
}) {
  const active = value.length > 0;
  const toggle = (picked: string, on: boolean) => {
    const next = on ? [...value, picked] : value.filter((v) => v !== picked);
    onChange(options.map((o) => o.value).filter((v) => next.includes(v)));
  };
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={label}
        className={cn(
          triggerBase,
          "h-9",
          active ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink hover:border-brand",
          className,
        )}
      >
        <span className="text-muted">{label}:</span>
        <span>
          {!active ? allLabel : value.length === 1 ? (options.find((o) => o.value === value[0])?.label ?? value[0]) : `${value.length} selected`}
        </span>
        <ChevronDown aria-hidden className="size-4" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={6} className={contentClass}>
          {options.map((option) => (
            <CheckItem key={option.value} checked={value.includes(option.value)} onChange={(on) => toggle(option.value, on)}>
              {option.label}
            </CheckItem>
          ))}
          {active && (
            <Menu.Item
              onSelect={() => onChange([])}
              className={cn(itemClass, "mt-1 border-t border-line font-bold text-brand")}
            >
              {allLabel}
            </Menu.Item>
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * The "Columns" button above a table: a window with one row per column.
 * Ticking a row shows or hides it straight away, and the arrows move a shown
 * column up or down (the table follows that order). `locked` columns stay on.
 * The choice lives in the address as `cols=a,b` (shown columns, in order, or
 * `cols=none`).
 */
export function ColumnsMenu({
  label,
  title,
  resetLabel,
  moveUp,
  moveDown,
  options,
  selected,
  defaults,
  locked = [],
}: {
  label: string;
  title: string;
  resetLabel: string;
  /** Button names with a `{label}` slot for the column name. */
  moveUp: string;
  moveDown: string;
  /** Every column that can be shown, with its label. */
  options: readonly FilterOption[];
  /** The shown columns, in order. */
  selected: readonly string[];
  defaults: readonly string[];
  locked?: readonly string[];
}) {
  const { setParam, pending } = useUrlParam();
  const [shown, setShown] = useState<string[]>([...selected]);
  const labelOf = (value: string) =>
    options.find((o) => o.value === value)?.label ?? value;
  const save = (next: string[]) => {
    setShown(next);
    setParam(
      "cols",
      next.join(",") === defaults.join(",")
        ? undefined
        : next.join(",") || "none",
    );
  };
  const move = (value: string, by: -1 | 1) => {
    const i = shown.indexOf(value);
    const j = i + by;
    if (i < 0 || j < 0 || j >= shown.length) return;
    const next = [...shown];
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };
  // Shown columns first, in their order; the hidden ones follow.
  const rows = [
    ...shown,
    ...options.map((o) => o.value).filter((v) => !shown.includes(v)),
  ];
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
        <Menu.Content
          align="end"
          sideOffset={6}
          className={cn(contentClass, "min-w-64")}
        >
          <Menu.Label className="px-2.5 py-1.5 text-xs font-extrabold tracking-wide text-muted uppercase">
            {title}
          </Menu.Label>
          {rows.map((value) => {
            const isShown = shown.includes(value);
            const isLocked = locked.includes(value);
            const index = shown.indexOf(value);
            return (
              <div key={value} className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <CheckItem
                    checked={isShown}
                    disabled={isLocked}
                    onChange={(on) =>
                      save(
                        on
                          ? [...shown, value]
                          : shown.filter((v) => v !== value),
                      )
                    }
                  >
                    {labelOf(value)}
                  </CheckItem>
                </div>
                {isShown && (
                  <>
                    <ArrowButton
                      label={moveUp.replace("{label}", labelOf(value))}
                      disabled={index === 0}
                      onMove={() => move(value, -1)}
                    >
                      <ArrowUp aria-hidden className="size-4" />
                    </ArrowButton>
                    <ArrowButton
                      label={moveDown.replace("{label}", labelOf(value))}
                      disabled={index === shown.length - 1}
                      onMove={() => move(value, 1)}
                    >
                      <ArrowDown aria-hidden className="size-4" />
                    </ArrowButton>
                  </>
                )}
              </div>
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

function ArrowButton({
  label,
  disabled,
  onMove,
  children,
}: {
  label: string;
  disabled: boolean;
  onMove: () => void;
  children: ReactNode;
}) {
  return (
    <Menu.Item
      aria-label={label}
      title={label}
      disabled={disabled}
      onSelect={(event) => {
        event.preventDefault();
        onMove();
      }}
      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-md text-muted outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-30 data-[highlighted]:bg-brand-soft data-[highlighted]:text-brand"
    >
      {children}
    </Menu.Item>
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

/** A price range (whole rupees): two number boxes that update the list after a short pause. */
export function PriceRange({
  label,
  minLabel,
  maxLabel,
  min,
  max,
}: {
  label: string;
  minLabel: string;
  maxLabel: string;
  min?: number;
  max?: number;
}) {
  const { setParams, pending } = useUrlParam();
  const [low, setLow] = useState(min === undefined ? "" : String(min));
  const [high, setHigh] = useState(max === undefined ? "" : String(max));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clean = (v: string) =>
    /^\d{1,8}$/.test(v) ? String(Number(v)) : undefined;
  const apply = (nextLow: string, nextHigh: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setParams({ minPrice: clean(nextLow), maxPrice: clean(nextHigh) }),
      600,
    );
  };
  const box = "h-10 w-24 rounded-md border bg-surface px-2.5 text-sm text-ink";
  const active = low !== "" || high !== "";
  return (
    <fieldset
      data-pending={pending || undefined}
      className={cn(
        "flex items-center gap-2 rounded-md border px-3 py-0",
        active ? "border-brand bg-brand-soft" : "border-line bg-surface",
      )}
    >
      <legend className="sr-only">{label}</legend>
      <span aria-hidden className="text-sm font-bold text-muted">
        {label}:
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        aria-label={minLabel}
        placeholder={minLabel}
        value={low}
        onChange={(event) => {
          setLow(event.target.value);
          apply(event.target.value, high);
        }}
        className={cn(box, "border-line")}
      />
      <span aria-hidden className="text-muted">
        –
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        aria-label={maxLabel}
        placeholder={maxLabel}
        value={high}
        onChange={(event) => {
          setHigh(event.target.value);
          apply(low, event.target.value);
        }}
        className={cn(box, "border-line")}
      />
    </fieldset>
  );
}
