"use client";

import { useRef, useState, type ReactNode } from "react";
import { categoryIcons, MAX_ICON_BYTES, resolveIcon } from "@/lib/category-icons";
import { cn } from "@/lib/cn";
import type { useFormValues } from "./form-fields";

type Values = ReturnType<typeof useFormValues>;

function Mark({ icon, name }: { icon: string; name: string }) {
  const mark = resolveIcon(icon, name);
  return (
    <span className="sv-side-icon" data-side-tone={mark.tone} aria-hidden>
      {mark.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- an admin-uploaded data URL
        <img src={mark.image} alt="" className="sv-side-img" />
      ) : (
        <svg className="ac-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {mark.mark}
        </svg>
      )}
    </span>
  );
}

const allowed = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

/** Pick a category's icon from the built-in set, or upload an image from this computer. */
export function IconField({
  name,
  label,
  help,
  values,
  className,
}: {
  name: string;
  label: ReactNode;
  help?: ReactNode;
  values: Values;
  className?: string;
}) {
  const [value, setValue] = useState(values.text(name));
  const [problem, setProblem] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const uploaded = value.startsWith("data:");
  const error = problem ?? values.error(name);

  function upload(picked: File | undefined) {
    if (!picked) return;
    if (!allowed.includes(picked.type)) return setProblem("Use a PNG, JPG, WebP or SVG image.");
    if (picked.size > MAX_ICON_BYTES) return setProblem(`The image is too large. Keep it under ${MAX_ICON_BYTES / 1000} KB.`);
    const reader = new FileReader();
    reader.onload = () => {
      setValue(String(reader.result));
      setProblem(null);
    };
    reader.readAsDataURL(picked);
  }

  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="text-sm font-semibold text-ink">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Built-in icons">
        {categoryIcons.map((icon) => (
          <button
            key={icon.key}
            type="button"
            role="radio"
            aria-checked={value === icon.key}
            title={icon.label}
            aria-label={icon.label}
            onClick={() => {
              setValue(icon.key);
              setProblem(null);
            }}
            className={cn(
              "grid size-12 place-items-center rounded-xl border bg-surface transition",
              value === icon.key ? "border-brand ring-2 ring-brand" : "border-line hover:border-brand",
            )}
          >
            <Mark icon={icon.key} name="" />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={file} type="file" accept={allowed.join(",")} className="hidden" onChange={(event) => upload(event.target.files?.[0])} />
        <button type="button" onClick={() => file.current?.click()} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:border-brand">
          Upload from this computer
        </button>
        {uploaded && (
          <>
            <Mark icon={value} name="" />
            <span className="text-sm text-muted">Your uploaded icon is selected.</span>
          </>
        )}
        {value && (
          <button type="button" onClick={() => setValue("")} className="text-sm font-semibold text-brand underline">
            Use the default icon
          </button>
        )}
      </div>
      {help && <p className="text-sm text-muted">{help}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
    </fieldset>
  );
}
