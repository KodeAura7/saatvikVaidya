"use client";

import { useRef } from "react";

export type TypeOption = { value: string; title: string; body: string };

/** Checkboxes named `name`, all ticked at first, with "Select all" and "Clear". */
export function TypeChecklist({
  name,
  legend,
  options,
  allLabel,
  noneLabel,
}: {
  name: string;
  legend: string;
  options: readonly TypeOption[];
  allLabel: string;
  noneLabel: string;
}) {
  const box = useRef<HTMLFieldSetElement>(null);
  const setAll = (checked: boolean) =>
    box.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((input) => {
      input.checked = checked;
    });
  return (
    <fieldset ref={box} className="grid gap-2">
      <legend className="mb-1 text-sm font-bold text-ink">{legend}</legend>
      <div className="flex gap-4">
        <button type="button" onClick={() => setAll(true)} className="min-h-11 text-sm font-bold text-brand hover:underline">
          {allLabel}
        </button>
        <button type="button" onClick={() => setAll(false)} className="min-h-11 text-sm font-bold text-brand hover:underline">
          {noneLabel}
        </button>
      </div>
      {options.map((option) => (
        <label key={option.value} className="flex items-start gap-3 text-sm text-ink">
          <input type="checkbox" name={name} value={option.value} defaultChecked className="mt-0.5 size-5 accent-brand" />
          <span>
            <span className="block font-bold">{option.title}</span>
            <span className="text-small text-muted">{option.body}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
