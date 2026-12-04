"use client";

import { startTransition, useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, inputClasses, useFieldIds } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { admin as copy } from "@/content/admin";
import { MAX_PRODUCT_SECTIONS, MAX_SECTION_BODY, MAX_SECTION_LABEL } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { idleForm, type FormState } from "@/server/admin/form";

const text = copy.catalogue.productSections;

type Section = { id: number; label: string; body: string };

/** A row being edited; `row` only tells React rows apart (new rows have no id yet). */
type Row = { row: number; id: number | null; label: string; body: string };

const toRows = (sections: Section[]): Row[] =>
  sections.map((section, index) => ({ row: index, ...section }));

const signature = (sections: Section[]) =>
  sections.map((section) => `${section.id}:${section.label}:${section.body}`).join("|");

/**
 * A product's extra page sections: any number (up to MAX_PRODUCT_SECTIONS),
 * each with a heading and text. Add, edit, reorder and remove them, then save
 * the whole list at once.
 */
export function ProductSections({
  sections,
  action,
}: {
  sections: Section[];
  action: (state: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, idleForm);
  const [rows, setRows] = useState<Row[]>(() => toRows(sections));
  const [nextRow, setNextRow] = useState(sections.length);
  // After a save the page brings the saved list (new sections now have an
  // id): start from it again, keeping the "saved" message.
  const saved = signature(sections);
  const [shown, setShown] = useState(saved);
  if (saved !== shown) {
    setShown(saved);
    setRows(toRows(sections));
    setNextRow(sections.length);
  }

  function add() {
    setRows([...rows, { row: nextRow, id: null, label: "", body: "" }]);
    setNextRow(nextRow + 1);
  }

  function change(row: number, patch: Partial<Row>) {
    setRows(rows.map((item) => (item.row === row ? { ...item, ...patch } : item)));
  }

  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(index + by, 0, item);
    setRows(next);
  }

  return (
    <form
      // Submitted by hand: a form `action` resets the fields after saving,
      // which puts these controlled fields out of step with their state.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      noValidate
      id="sections"
      aria-labelledby="sections-title"
      className="mt-6 rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <h2 id="sections-title" className="text-h3 text-ink">
        {text.title}
      </h2>
      <p className="mt-1 text-small text-muted">{text.description(MAX_PRODUCT_SECTIONS)}</p>
      {state.fieldErrors?.sections && (
        <p role="alert" className="mt-2 text-small font-semibold text-danger">
          {state.fieldErrors.sections}
        </p>
      )}
      {rows.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-line p-4 text-small text-muted">
          {text.empty}
        </p>
      ) : (
        <ol className="mt-4 flex flex-col gap-3">
          {rows.map((row, index) => (
            <li
              key={row.row}
              className="flex flex-col gap-3 rounded-md border border-line bg-surface-alt/50 p-3 sm:p-4"
            >
              <input type="hidden" name="sectionId" value={row.id ?? ""} />
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <Input
                  name="sectionLabel"
                  label={text.label(index + 1)}
                  value={row.label}
                  onChange={(event) => change(row.row, { label: event.target.value })}
                  maxLength={MAX_SECTION_LABEL}
                  error={state.fieldErrors?.[`sectionLabel-${index}`]}
                  wrapperClassName="min-w-0 sm:flex-1"
                />
                <div className="flex shrink-0 justify-end gap-1 sm:mb-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={text.moveUp(index + 1)}
                    icon={<ArrowUp aria-hidden className="size-4" />}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={index === rows.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={text.moveDown(index + 1)}
                    icon={<ArrowDown aria-hidden className="size-4" />}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setRows(rows.filter((other) => other.row !== row.row))}
                    aria-label={text.remove(index + 1)}
                    icon={<Trash2 aria-hidden className="size-4" />}
                  />
                </div>
              </div>
              <BodyField
                label={text.body(index + 1)}
                value={row.body}
                onChange={(body) => change(row.row, { body })}
                error={state.fieldErrors?.[`sectionBody-${index}`]}
              />
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {rows.length < MAX_PRODUCT_SECTIONS && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={add}
            icon={<Plus aria-hidden className="size-4" />}
          >
            {text.add}
          </Button>
        )}
        <Button type="submit" size="sm" loading={pending}>
          {text.save}
        </Button>
        {state.status === "success" && (
          <p role="status" className="text-small font-semibold text-success">
            {state.message}
          </p>
        )}
        {state.status === "error" && state.message && (
          <p role="alert" className="text-small font-semibold text-danger">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

function BodyField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (body: string) => void;
  error?: string;
}) {
  const ids = useFieldIds(undefined, { error });
  return (
    <Field ids={ids} label={label} error={error}>
      <textarea
        id={ids.inputId}
        name="sectionBody"
        rows={5}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={MAX_SECTION_BODY}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={cn(inputClasses, "h-auto py-3 leading-normal")}
      />
    </Field>
  );
}
