"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { catalogue } from "@/content/catalogue";

type Option = { key: string; name: string };

/**
 * The "Filter by disease / care area" control: a button that opens a list of
 * care areas to tick, any number at once. The ticks belong to the page's
 * filter form (`form` is its id) and apply as soon as they change, so the
 * list updates without a reload (see LiveFilters). The choices are the
 * practice areas from Admin > Categories that have products.
 */
export function CareAreaFilter({
  form,
  label,
  ariaLabel,
  allLabel,
  options,
  selected,
}: {
  form: string;
  label: string;
  ariaLabel: string;
  allLabel: string;
  options: Option[];
  selected: string[];
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const names = options.filter((option) => selected.includes(option.key)).map((option) => option.name);
  const summary =
    names.length === 0 ? allLabel : names.length === 1 ? names[0] : catalogue.filters.areasSelected(names.length);

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const submit = () => (document.getElementById(form) as HTMLFormElement | null)?.requestSubmit();

  return (
    <div ref={root} className="svs-careareas">
      <span id={`${panelId}-label`}>{label}</span>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${ariaLabel}: ${summary}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{summary}</span>
        <ChevronDown aria-hidden className="size-4" />
      </button>
      {open && (
        <div id={panelId} role="group" aria-labelledby={`${panelId}-label`} className="svs-careareas-panel">
          {/* Remounts when the URL's choice changes (a chip, say), so the ticks follow it. */}
          <div key={selected.join(",")} className="flex flex-col">
            {options.map((option) => (
              <label key={option.key}>
                <input
                  type="checkbox"
                  name="area"
                  form={form}
                  value={option.key}
                  defaultChecked={selected.includes(option.key)}
                  onChange={submit}
                />
                <span>{option.name}</span>
              </label>
            ))}
          </div>
          {selected.length > 0 && (
            <button
              type="button"
              className="svs-careareas-clear"
              onClick={(event) => {
                const panel = event.currentTarget.parentElement;
                panel?.querySelectorAll<HTMLInputElement>('input[name="area"]').forEach((box) => (box.checked = false));
                submit();
              }}
            >
              {allLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
