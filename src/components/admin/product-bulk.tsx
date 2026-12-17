"use client";

import { createContext, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { bulkDeleteAction, bulkUpdateAction, type BulkState } from "@/app/admin/catalogue/bulk-actions";
import { dangerButtonClasses } from "@/components/admin/confirm-delete";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { productBulk as copy } from "@/content/product-bulk";
import { cn } from "@/lib/cn";
import { gstRates, medicineTypes, productSystems } from "@/lib/catalogue";

type Option = { id: number; name: string };
type Line = "top" | "brand";

type Selection = {
  selected: Set<number>;
  pageIds: number[];
  toggle: (id: number) => void;
  setAll: (on: boolean) => void;
  clear: () => void;
};

const SelectionContext = createContext<Selection | null>(null);

export function useSelection() {
  const value = useContext(SelectionContext);
  if (!value) throw new Error("Bulk selection used outside BulkProvider");
  return value;
}

/** Holds which products of the list's page are ticked. */
export function BulkProvider({ pageIds, children }: { pageIds: number[]; children: ReactNode }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const value = useMemo<Selection>(
    () => ({
      selected,
      pageIds,
      toggle: (id) =>
        setSelected((current) => {
          const next = new Set(current);
          if (!next.delete(id)) next.add(id);
          return next;
        }),
      setAll: (on) => setSelected(on ? new Set(pageIds) : new Set()),
      clear: () => setSelected(new Set()),
    }),
    [selected, pageIds],
  );
  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

const boxClasses = "size-5 cursor-pointer accent-brand";

export function RowCheck({ id, name, label }: { id: number; name: string; label?: string }) {
  const { selected, toggle } = useSelection();
  return (
    <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        checked={selected.has(id)}
        onChange={() => toggle(id)}
        aria-label={label ?? copy.selectRow(name)}
        className={boxClasses}
      />
    </label>
  );
}

/** The header's select-all (tables) and a labelled one above the cards (phones). */
export function SelectAllCheck({ phone = false, label = copy.selectAll }: { phone?: boolean; label?: string }) {
  const { selected, pageIds, setAll } = useSelection();
  const all = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const some = !all && pageIds.some((id) => selected.has(id));
  return (
    <label
      className={cn(
        "min-h-11 min-w-11 cursor-pointer items-center justify-center gap-3",
        phone ? "flex justify-start text-sm font-bold text-ink md:hidden" : "hidden md:inline-flex",
      )}
    >
      <input
        type="checkbox"
        checked={all}
        ref={(el) => {
          if (el) el.indeterminate = some;
        }}
        onChange={(event) => setAll(event.target.checked)}
        aria-label={phone ? undefined : label}
        className={boxClasses}
      />
      {phone && label}
    </label>
  );
}

/** Opens each product's edit page in its own browser tab (one click, so pop-up blockers allow it). */
function openInNewTabs(ids: number[]) {
  for (const id of ids) window.open(`/admin/catalogue/${id}/edit`, "_blank", "noopener");
}

/** The bar above the list: appears once something is ticked. */
export function BulkBar({ line, brands, forms }: { line: Line; brands: Option[]; forms: Option[] }) {
  const { selected, clear } = useSelection();
  const [result, setResult] = useState<BulkState | null>(null);
  const count = selected.size;
  const done = (state: BulkState) => {
    setResult(state);
    if (state.ok) clear();
  };

  return (
    <div className="mt-3 flex flex-col gap-3">
      <SelectAllCheck phone />
      {count > 0 && (
        <div
          role="toolbar"
          aria-label={copy.selected(count)}
          className="sticky top-16 z-50 flex flex-wrap items-center gap-3 rounded-xl border border-brand bg-surface p-3 shadow-card max-sm:flex-col max-sm:items-stretch"
        >
          <p role="status" className="font-bold text-ink sm:mr-auto">
            {copy.selected(count)}
          </p>
          <Button
            type="button"
            variant="secondary"
            icon={<ExternalLink aria-hidden className="size-4" />}
            onClick={() => openInNewTabs([...selected])}
          >
            {copy.openInTabs}
          </Button>
          <UpdateDialog line={line} ids={[...selected]} brands={brands} forms={forms} onDone={done} />
          <DeleteDialog line={line} ids={[...selected]} onDone={done} />
          <Button type="button" variant="link" onClick={clear}>
            {copy.clear}
          </Button>
        </div>
      )}
      {result && <FormAlert tone={result.ok ? "success" : "error"}>{result.message}</FormAlert>}
    </div>
  );
}

function IdFields({ ids, line }: { ids: number[]; line: Line }) {
  return (
    <>
      <input type="hidden" name="line" value={line} />
      {ids.map((id) => (
        <input key={id} type="hidden" name="ids" value={id} />
      ))}
    </>
  );
}

function DeleteDialog({ line, ids, onDone }: { line: Line; ids: number[]; onDone: (state: BulkState) => void }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const text = copy.deleteDialog;
  return (
    <Modal open={open} onOpenChange={setOpen}>
      <ModalTrigger asChild>
        <Button variant="secondary" icon={<Trash2 aria-hidden className="size-4" />} className={dangerButtonClasses}>
          {copy.delete}
        </Button>
      </ModalTrigger>
      <ModalContent title={text.title(ids.length)} description={text.body}>
        <form
          action={(formData) =>
            startTransition(async () => {
              onDone(await bulkDeleteAction(formData));
              setOpen(false);
            })
          }
          className="flex flex-wrap gap-3 max-sm:*:w-full"
        >
          <IdFields ids={ids} line={line} />
          <Button type="submit" variant="secondary" loading={pending} className={dangerButtonClasses}>
            {text.confirm}
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {text.cancel}
          </Button>
        </form>
      </ModalContent>
    </Modal>
  );
}

function Field({ name, label, hint, children }: { name: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <label htmlFor={`bulk-${name}`} className="mb-1.5 text-xs font-extrabold text-ink">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-small text-muted">{hint}</p>}
    </div>
  );
}

function UpdateDialog({
  line,
  ids,
  brands,
  forms,
  onDone,
}: {
  line: Line;
  ids: number[];
  brands: Option[];
  forms: Option[];
  onDone: (state: BulkState) => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const text = copy.updateDialog;
  const select = (name: string, options: { value: string; label: string }[]) => (
    <select id={`bulk-${name}`} name={name} defaultValue="" className={cn(inputClasses, "cursor-pointer")}>
      <option value="">{text.keep}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
  const yesNo = [
    { value: "yes", label: text.yes },
    { value: "no", label: text.no },
  ];
  const input = (name: string, inputMode?: "decimal" | "numeric") => (
    <input id={`bulk-${name}`} name={name} type="text" inputMode={inputMode} autoComplete="off" className={inputClasses} />
  );

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <ModalTrigger asChild>
        <Button variant="secondary" icon={<Pencil aria-hidden className="size-4" />}>
          {copy.update}
        </Button>
      </ModalTrigger>
      <ModalContent title={text.title(ids.length)} description={text.description}>
        <form
          action={(formData) =>
            startTransition(async () => {
              const state = await bulkUpdateAction(formData);
              if (state.ok) {
                setOpen(false);
                onDone(state);
              } else setError(state.message);
            })
          }
          className="flex flex-col gap-4"
        >
          <IdFields ids={ids} line={line} />
          <Field name="active" label={text.fields.active}>
            {select("active", yesNo)}
          </Field>
          <Field name="featured" label={text.fields.featured}>
            {select("featured", yesNo)}
          </Field>
          {line === "top" && (
            <Field name="brandId" label={text.fields.brandId}>
              {select("brandId", brands.map((b) => ({ value: String(b.id), label: b.name })))}
            </Field>
          )}
          <Field name="formId" label={text.fields.formId}>
            {select("formId", forms.map((f) => ({ value: String(f.id), label: f.name })))}
          </Field>
          <Field name="system" label={text.fields.system}>
            {select("system", productSystems.map((key) => ({ value: key, label: text.systems[key] })))}
          </Field>
          <Field name="medicineType" label={text.fields.medicineType}>
            {select("medicineType", medicineTypes.map((key) => ({ value: key, label: text.medicineTypes[key] })))}
          </Field>
          <Field name="gstRate" label={text.fields.gstRate}>
            {select("gstRate", gstRates.map((rate) => ({ value: String(rate), label: `${rate}%` })))}
          </Field>
          <Field name="moq" label={text.fields.moq}>
            {input("moq", "numeric")}
          </Field>
          <Field name="pricePercent" label={text.fields.pricePercent} hint={text.hints.pricePercent}>
            {input("pricePercent", "decimal")}
          </Field>
          {line === "brand" && (
            <>
              <Field name="brandMinQty" label={text.fields.brandMinQty}>
                {input("brandMinQty", "numeric")}
              </Field>
              <Field name="brandUnitPrice" label={text.fields.brandUnitPrice} hint={text.hints.brandUnitPrice}>
                {input("brandUnitPrice", "decimal")}
              </Field>
              <Field name="brandUnitLabel" label={text.fields.brandUnitLabel}>
                {input("brandUnitLabel")}
              </Field>
            </>
          )}
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <div className="flex flex-wrap gap-3 max-sm:*:w-full">
            <Button type="submit" loading={pending}>
              {text.apply}
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {text.cancel}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
