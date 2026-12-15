"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Check, Trash2, Upload } from "lucide-react";
import {
  applyImportAction,
  checkImportAction,
  readImportFileAction,
} from "@/app/admin/catalogue/import/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { productImport as copy } from "@/content/product-import";
import { cn } from "@/lib/cn";
import {
  REQUIRED_FIELDS,
  fieldsForLine,
  guessMapping,
  type ImportField,
  type ImportRowValues,
  type ProductImportLine,
} from "@/lib/product-import";
import type { RowCheck } from "@/server/admin/product-import";

type Option = { id: number; name: string };
type Step = "upload" | "map" | "review" | "done";
type Row = { id: number; values: ImportRowValues };

const nameKey = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

const SELECTS: Partial<Record<ImportField, { value: string; label: string }[]>> = {
  system: [
    { value: "", label: "Ayurveda" },
    { value: "AYURVEDA", label: "Ayurveda" },
    { value: "UNANI", label: "Unani" },
  ],
  medicineType: [
    { value: "", label: "Ayurvedic" },
    { value: "AYURVEDIC", label: "Ayurvedic" },
    { value: "PATENT", label: "Patent" },
  ],
  active: [
    { value: "", label: "Yes" },
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ],
  featured: [
    { value: "", label: "No" },
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ],
};

const TEXTAREAS: ImportField[] = ["description", "ingredients", "dosage"];
const WIDE: ImportField[] = ["name", "description", "ingredients", "dosage", "areas", "slug"];

/**
 * Product CSV import: upload → match columns to fields → check and edit the
 * rows in a table → import. The server checks every row with the product
 * form's rules; nothing is added until every row is ready.
 */
export function ProductImport({
  initialLine,
  brands,
  forms,
}: {
  initialLine: ProductImportLine;
  brands: Option[];
  forms: Option[];
}) {
  const [step, setStep] = useState<Step>("upload");
  const [line, setLine] = useState<ProductImportLine>(initialLine);
  const [headers, setHeaders] = useState<string[]>([]);
  const [fileRows, setFileRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<ImportField, number> | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [checks, setChecks] = useState<RowCheck[] | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [created, setCreated] = useState(0);
  const [pending, startTransition] = useTransition();
  const nextId = useRef(1);

  const fields = fieldsForLine(line);
  const required = REQUIRED_FIELDS[line];

  function reset() {
    setStep("upload");
    setHeaders([]);
    setFileRows([]);
    setMapping(null);
    setRows([]);
    setChecks(null);
    setMessage(null);
  }

  function readFile(formData: FormData) {
    setMessage(null);
    startTransition(async () => {
      const result = await readImportFileAction(formData);
      if (!result.ok) {
        setMessage({ tone: "error", text: result.error });
        return;
      }
      setHeaders(result.headers);
      setFileRows(result.rows);
      setMapping(guessMapping(result.headers));
      setStep("map");
    });
  }

  const missing = mapping ? required.filter((field) => mapping[field] < 0) : [];

  /** Builds the table's rows from the file using the chosen columns. */
  function buildRows() {
    if (!mapping) return;
    const brandByKey = new Map(brands.map((b) => [nameKey(b.name), b.name]));
    const formByKey = new Map(forms.map((f) => [nameKey(f.name), f.name]));
    const built: Row[] = fileRows.map((cells) => {
      const values: ImportRowValues = {};
      for (const field of fields) {
        const index = mapping[field];
        if (index >= 0) values[field] = cells[index] ?? "";
      }
      // Use the catalogue's own spelling when a name matches.
      if (values.brand) values.brand = brandByKey.get(nameKey(values.brand)) ?? values.brand;
      if (values.form) values.form = formByKey.get(nameKey(values.form)) ?? values.form;
      if (values.system) values.system = values.system.trim().toUpperCase();
      if (values.medicineType) values.medicineType = values.medicineType.trim().toUpperCase();
      return { id: nextId.current++, values };
    });
    setRows(built);
    setChecks(null);
    setMessage(null);
    setStep("review");
  }

  function edit(id: number, field: ImportField, value: string) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, values: { ...row.values, [field]: value } } : row)));
    setChecks(null);
  }

  function remove(ids: Set<number>) {
    setRows((current) => current.filter((row) => !ids.has(row.id)));
    setChecks(null);
  }

  function check() {
    setMessage(null);
    startTransition(async () => {
      const result = await checkImportAction(rows.map((r) => r.values), line);
      if (!result.ok) setMessage({ tone: "error", text: result.error });
      else setChecks(result.checks);
    });
  }

  function importAll() {
    setMessage(null);
    startTransition(async () => {
      const result = await applyImportAction(rows.map((r) => r.values), line);
      if (result.ok) {
        setCreated(result.created);
        setStep("done");
        return;
      }
      setMessage({ tone: "error", text: result.error });
      if (result.checks) {
        const done = result.created ?? 0;
        // Rows already added are taken out of the table.
        setRows((current) => current.slice(done));
        setChecks(result.checks.slice(done));
      }
    });
  }

  const bad = checks ? checks.filter((c) => !c.ok).length : 0;
  const good = checks ? checks.length - bad : 0;
  const stepIndex = ["upload", "map", "review", "done"].indexOf(step);

  return (
    <div className="mt-6 flex flex-col gap-6">
      <ol aria-label="Steps" className="flex flex-wrap gap-2 text-small font-bold">
        {copy.steps.map((label, index) => (
          <li
            key={label}
            aria-current={index === stepIndex ? "step" : undefined}
            className={cn(
              "rounded-full border px-3 py-1.5",
              index === stepIndex
                ? "border-brand bg-brand text-white"
                : index < stepIndex
                  ? "border-line bg-surface-alt text-brand"
                  : "border-line bg-surface text-muted",
            )}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>

      {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}

      {step === "upload" && (
        <form
          action={readFile}
          className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5"
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-xs font-extrabold text-ink">{copy.upload.lineLabel}</legend>
            {(["top", "brand"] as const).map((key) => (
              <label key={key} className="flex min-h-11 items-center gap-3 text-sm font-bold text-ink">
                <input
                  type="radio"
                  name="line"
                  value={key}
                  checked={line === key}
                  onChange={() => setLine(key)}
                  className="size-5 accent-brand"
                />
                {copy.upload.lines[key]}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-col">
            <label htmlFor="product-import-file" className="mb-1.5 text-xs font-extrabold text-ink">
              {copy.upload.fileLabel}
            </label>
            <input
              id="product-import-file"
              name="file"
              type="file"
              accept=".csv,text/csv"
              required
              aria-describedby="product-import-help"
              className="min-h-11 text-sm text-ink file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-md file:border file:border-line file:bg-surface-alt file:px-4 file:font-bold file:text-brand"
            />
            <p id="product-import-help" className="mt-1.5 text-small text-muted">
              {copy.upload.fileHelp}
            </p>
          </div>
          <Button
            type="submit"
            variant="secondary"
            loading={pending}
            icon={<Upload aria-hidden className="size-4" />}
            className="w-fit max-sm:w-full"
          >
            {copy.upload.submit}
          </Button>
        </form>
      )}

      {step === "map" && mapping && (
        <section aria-labelledby="map-title" className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <div>
            <h2 id="map-title" className="text-lg font-extrabold text-ink">
              {copy.map.title}
            </h2>
            <p className="mt-1 text-small text-muted">{copy.map.fileSummary(fileRows.length, headers.length)}</p>
            <p className="mt-1 text-small text-muted">{copy.map.help}</p>
          </div>
          <ul className="flex flex-col divide-y divide-line">
            {fields.map((field) => {
              const index = mapping[field];
              const fallback = (copy.fallbacks as Record<string, string>)[field];
              const isRequired = required.includes(field);
              return (
                <li key={field} className="grid gap-2 py-3 md:grid-cols-[1fr_1fr_1fr] md:items-center">
                  <label htmlFor={`map-${field}`} className="text-sm font-bold text-ink">
                    {copy.fields[field]}
                    {isRequired && <span aria-hidden> *</span>}
                    {!isRequired && fallback && <span className="block text-small font-normal text-muted">{fallback}</span>}
                  </label>
                  <select
                    id={`map-${field}`}
                    value={index}
                    onChange={(event) => setMapping({ ...mapping, [field]: Number(event.target.value) })}
                    className={cn(inputClasses, "cursor-pointer")}
                  >
                    <option value={-1}>{copy.map.skip}</option>
                    {headers.map((header, i) => (
                      <option key={i} value={i}>
                        {header || `Column ${i + 1}`}
                      </option>
                    ))}
                  </select>
                  <p className="truncate text-small text-muted" aria-label={copy.map.sample}>
                    {index >= 0 ? (fileRows[0]?.[index] ?? "") : ""}
                  </p>
                </li>
              );
            })}
          </ul>
          {missing.length > 0 && (
            <FormAlert tone="error">{copy.map.needed(missing.map((field) => copy.fields[field]))}</FormAlert>
          )}
          <div className="flex flex-wrap gap-2 max-sm:flex-col">
            <Button type="button" variant="secondary" onClick={reset}>
              {copy.map.back}
            </Button>
            <Button type="button" disabled={missing.length > 0} onClick={buildRows}>
              {copy.map.next}
            </Button>
          </div>
        </section>
      )}

      {step === "review" && (
        <section aria-labelledby="review-title" className="flex flex-col gap-4">
          <div>
            <h2 id="review-title" className="text-lg font-extrabold text-ink">
              {copy.review.title}
            </h2>
            <p className="mt-1 text-small text-muted">{copy.review.help}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-sm:flex-col max-sm:items-stretch">
            <Button type="button" variant="secondary" onClick={() => setStep("map")}>
              {copy.review.back}
            </Button>
            <Button type="button" variant="secondary" loading={pending} onClick={check} disabled={rows.length === 0}>
              {pending ? copy.review.checking : copy.review.check}
            </Button>
            {checks && bad > 0 && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => remove(new Set(rows.filter((_, i) => !checks[i]?.ok).map((r) => r.id)))}
              >
                {copy.review.removeAll}
              </Button>
            )}
            <Button
              type="button"
              loading={pending}
              disabled={!checks || bad > 0 || rows.length === 0}
              onClick={importAll}
            >
              {copy.review.import(rows.length)}
            </Button>
          </div>
          <p role="status" className="text-small font-bold text-ink">
            {checks ? copy.review.summary(good, bad) : rows.length ? copy.review.notChecked : ""}
          </p>

          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-sm text-muted">
              {copy.review.empty}
            </p>
          ) : (
            <div className="md:relative md:overflow-x-auto md:rounded-xl md:border md:border-line md:bg-surface md:shadow-card">
              <table role="table" className="w-full text-sm max-md:block md:min-w-max">
                <caption className="sr-only">{copy.review.title}</caption>
                <thead role="rowgroup" className="bg-surface-alt text-left max-md:sr-only">
                  <tr role="row">
                    <th scope="col" role="columnheader" className="px-3 py-3 text-xs font-extrabold text-muted uppercase">
                      {copy.review.rowLabel}
                    </th>
                    {fields.map((field) => (
                      <th
                        key={field}
                        scope="col"
                        role="columnheader"
                        className={cn(
                          "px-3 py-3 text-xs font-extrabold tracking-wide text-muted uppercase",
                          WIDE.includes(field) ? "min-w-56" : "min-w-32",
                        )}
                      >
                        {copy.fields[field]}
                      </th>
                    ))}
                    <th scope="col" role="columnheader" className="px-3 py-3 text-xs font-extrabold text-muted uppercase">
                      {copy.review.resultLabel}
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup" className="max-md:flex max-md:flex-col max-md:gap-3">
                  {rows.map((row, rowIndex) => {
                    const rowCheck = checks?.[rowIndex];
                    return (
                      <tr
                        key={row.id}
                        role="row"
                        data-row-ok={rowCheck ? String(rowCheck.ok) : undefined}
                        className={cn(
                          "align-top max-md:flex max-md:flex-col max-md:gap-3 max-md:rounded-lg max-md:border max-md:bg-surface max-md:p-4 max-md:shadow-card md:border-t md:border-line",
                          rowCheck && !rowCheck.ok ? "max-md:border-danger" : "max-md:border-line",
                        )}
                      >
                        <td role="cell" className="px-3 py-3 max-md:flex max-md:items-center max-md:justify-between max-md:p-0">
                          <span className="font-bold text-ink">
                            <span className="md:sr-only">{copy.review.rowLabel} </span>
                            {rowIndex + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => remove(new Set([row.id]))}
                            aria-label={copy.review.remove(rowIndex + 1)}
                            className="inline-flex size-11 items-center justify-center rounded-md text-muted hover:bg-surface-alt hover:text-danger"
                          >
                            <Trash2 aria-hidden className="size-4.5" />
                          </button>
                        </td>
                        {fields.map((field) => (
                          <td
                            key={field}
                            role="cell"
                            data-label={copy.fields[field]}
                            className="px-2 py-2 max-md:p-0"
                          >
                            <label className="mb-1 block text-small font-bold text-muted md:sr-only">
                              {copy.fields[field]}
                            </label>
                            <Cell
                              field={field}
                              value={row.values[field] ?? ""}
                              error={rowCheck?.errors[field]}
                              label={copy.review.cell(copy.fields[field], rowIndex + 1)}
                              options={field === "brand" ? brands : field === "form" ? forms : undefined}
                              onChange={(value) => edit(row.id, field, value)}
                            />
                          </td>
                        ))}
                        <td role="cell" className="px-3 py-3 max-md:p-0">
                          {rowCheck?.ok && (
                            <span className="inline-flex items-center gap-1 font-bold text-brand">
                              <Check aria-hidden className="size-4" />
                              {copy.review.ready}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!checks && rows.length > 0 && <p className="text-small text-muted">{copy.review.unchecked}</p>}
        </section>
      )}

      {step === "done" && (
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <FormAlert tone="success">{copy.done.title(created)}</FormAlert>
          <div className="flex flex-wrap gap-2 max-sm:flex-col">
            <Link
              href={line === "brand" ? "/admin/catalogue/build-your-brand" : "/admin/catalogue"}
              className={buttonClasses()}
            >
              {copy.done.list}
            </Link>
            <Button type="button" variant="secondary" onClick={reset}>
              {copy.done.again}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

/** One editable cell with its problem (if any) under it. */
function Cell({
  field,
  value,
  error,
  label,
  options,
  onChange,
}: {
  field: ImportField;
  value: string;
  error?: string;
  label: string;
  options?: Option[];
  onChange: (value: string) => void;
}) {
  const common = {
    "aria-label": label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `err-${label}` : undefined,
    className: cn(inputClasses, "h-11 text-sm", error && "border-danger"),
  };
  const fixed = SELECTS[field];
  let control;
  if (options) {
    const known = options.some((option) => option.name === value);
    control = (
      <select {...common} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{copy.review.choose}</option>
        {!known && value !== "" && <option value={value}>{value}</option>}
        {options.map((option) => (
          <option key={option.id} value={option.name}>
            {option.name}
          </option>
        ))}
      </select>
    );
  } else if (fixed) {
    const known = fixed.some((option) => option.value === value);
    control = (
      <select {...common} value={value} onChange={(e) => onChange(e.target.value)}>
        {!known && <option value={value}>{value}</option>}
        {fixed.map((option, i) => (
          <option key={i} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else if (TEXTAREAS.includes(field)) {
    control = (
      <textarea
        {...common}
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(common.className, "h-auto min-h-11 py-2")}
      />
    );
  } else {
    control = (
      <input
        {...common}
        type="text"
        inputMode={["mrp", "professionalPrice", "gstRate", "moq", "brandMinQty", "brandUnitPrice", "brandMaxMrp"].includes(field) ? "decimal" : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <>
      {control}
      {error && (
        <p id={`err-${label}`} className="mt-1 text-small font-bold text-danger">
          {error}
        </p>
      )}
    </>
  );
}
