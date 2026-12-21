"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { bulkUpdateInventoryAction, type InventoryBulkState } from "@/app/admin/inventory/bulk-actions";
import { useSelection } from "@/components/admin/product-bulk";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { inventory } from "@/content/inventory";
import { inventoryTools } from "@/content/inventory-tools";
import { cn } from "@/lib/cn";
import { componentTypes } from "@/lib/inventory";

type Scope = "b2c" | "b2b";
const text = inventoryTools.bulk;

/** The bar above an inventory list: appears once rows are ticked, to update them together. */
export function InventoryBulkBar({ scope }: { scope: Scope }) {
  const { selected, clear } = useSelection();
  const [result, setResult] = useState<InventoryBulkState | null>(null);
  const count = selected.size;
  return (
    <div className="mt-3 flex flex-col gap-3">
      {count > 0 && (
        <div
          role="toolbar"
          aria-label={text.selected(count)}
          className="sticky top-16 z-50 flex flex-wrap items-center gap-3 rounded-xl border border-brand bg-surface p-3 shadow-card max-sm:flex-col max-sm:items-stretch"
        >
          <p role="status" className="font-bold text-ink sm:mr-auto">
            {text.selected(count)}
          </p>
          <UpdateDialog
            scope={scope}
            ids={[...selected]}
            onDone={(state) => {
              setResult(state);
              if (state.ok) clear();
            }}
          />
          <Button type="button" variant="link" onClick={clear}>
            {text.clear}
          </Button>
        </div>
      )}
      {result && <FormAlert tone={result.ok ? "success" : "error"}>{result.message}</FormAlert>}
    </div>
  );
}

function Field({ name, label, hint, children }: { name: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <label htmlFor={`inv-bulk-${name}`} className="mb-1.5 text-xs font-extrabold text-ink">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-small text-muted">{hint}</p>}
    </div>
  );
}

function UpdateDialog({ scope, ids, onDone }: { scope: Scope; ids: number[]; onDone: (state: InventoryBulkState) => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const select = (name: string, options: { value: string; label: string }[]) => (
    <select id={`inv-bulk-${name}`} name={name} defaultValue="" className={cn(inputClasses, "cursor-pointer")}>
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
    <input id={`inv-bulk-${name}`} name={name} type="text" inputMode={inputMode} autoComplete="off" className={inputClasses} />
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
          {text.update}
        </Button>
      </ModalTrigger>
      <ModalContent title={text.dialogTitle(ids.length)} description={text.dialogDescription}>
        <form
          action={(formData) =>
            startTransition(async () => {
              const state = await bulkUpdateInventoryAction(formData);
              if (state.ok) {
                setOpen(false);
                onDone(state);
              } else setError(state.message);
            })
          }
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="scope" value={scope} />
          {ids.map((id) => (
            <input key={id} type="hidden" name="ids" value={id} />
          ))}
          <Field name="lowThreshold" label={text.fields.lowThreshold} hint={text.hints.lowThreshold}>
            {input("lowThreshold", "decimal")}
          </Field>
          {scope === "b2b" && (
            <Field name="lowThresholdUnit" label={text.fields.lowThresholdUnit}>
              {select(
                "lowThresholdUnit",
                ["pcs", "g", "kg", "ml", "L"].map((unit) => ({ value: unit, label: unit })),
              )}
            </Field>
          )}
          <Field name="purchaseCost" label={text.fields.purchaseCost}>
            {input("purchaseCost", "decimal")}
          </Field>
          <Field name="costPercent" label={text.fields.costPercent} hint={text.hints.costPercent}>
            {input("costPercent", "decimal")}
          </Field>
          <Field name="addQuantity" label={text.fields.addQuantity} hint={text.hints.addQuantity}>
            {input("addQuantity", "decimal")}
          </Field>
          {scope === "b2b" && (
            <Field name="addQuantityUnit" label={text.fields.addQuantityUnit}>
              {select(
                "addQuantityUnit",
                ["pcs", "g", "kg", "ml", "L"].map((unit) => ({ value: unit, label: unit })),
              )}
            </Field>
          )}
          {scope === "b2b" && (
            <>
              <Field name="active" label={text.fields.active}>
                {select("active", yesNo)}
              </Field>
              <Field name="madeToOrder" label={text.fields.madeToOrder}>
                {select("madeToOrder", yesNo)}
              </Field>
              <Field name="componentType" label={text.fields.componentType}>
                {select(
                  "componentType",
                  componentTypes.map((type) => ({ value: type, label: inventory.componentTypes[type] ?? type })),
                )}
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
