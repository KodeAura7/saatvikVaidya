"use client";

import { useRef, useState, useTransition } from "react";
import { applyInventoryImportAction, checkInventoryImportAction } from "@/app/admin/inventory/import/actions";
import { DataTable, TBody, THead, Td, Th, Tr } from "@/components/admin/data-table";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { inventoryTools } from "@/content/inventory-tools";
import type { InventoryImportResult, InventoryRowCheck } from "@/server/admin/inventory-io";

const text = inventoryTools.import;
type Scope = "b2c" | "b2b";

/** Choose a CSV, see what each row would do, then import it. Nothing changes until every row is fine. */
export function InventoryImport({ initialScope }: { initialScope: Scope }) {
  const [scope, setScope] = useState<Scope>(initialScope);
  const [file, setFile] = useState<File | null>(null);
  const [checks, setChecks] = useState<InventoryRowCheck[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const reset = () => {
    setChecks(null);
    setError(null);
    setDone(null);
  };
  const send = (action: typeof checkInventoryImportAction, afterwards: (result: InventoryImportResult) => void) => {
    if (!file) {
      setError(text.errors.file);
      return;
    }
    const formData = new FormData();
    formData.set("scope", scope);
    formData.set("file", file);
    startTransition(async () => afterwards(await action(formData)));
  };

  const problems = checks?.filter((check) => check.error).length ?? 0;
  const actionable = checks?.filter((check) => !check.error && check.action !== "unchanged").length ?? 0;
  const columns = scope === "b2c" ? text.columnsB2c : text.columnsB2b;

  return (
    <div className="mt-6 flex flex-col gap-5">
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2">
        <div className="flex flex-col">
          <label htmlFor="import-scope" className="mb-1.5 text-xs font-extrabold text-ink">
            {text.scopeLabel}
          </label>
          <select
            id="import-scope"
            value={scope}
            onChange={(event) => {
              setScope(event.target.value as Scope);
              reset();
            }}
            className={`${inputClasses} cursor-pointer`}
          >
            <option value="b2c">{text.scopes.b2c}</option>
            <option value="b2b">{text.scopes.b2b}</option>
          </select>
        </div>
        <div className="flex flex-col">
          <label htmlFor="import-file" className="mb-1.5 text-xs font-extrabold text-ink">
            {text.fileLabel}
          </label>
          <input
            ref={input}
            id="import-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              reset();
            }}
            className={`${inputClasses} cursor-pointer py-2.5`}
          />
        </div>
        <p className="text-small text-muted sm:col-span-2">{text.fileHint}</p>
        <div className="flex flex-wrap gap-3 sm:col-span-2 max-sm:*:w-full">
          <Button
            type="button"
            loading={pending && checks === null}
            onClick={() =>
              send(checkInventoryImportAction, (result) => {
                setDone(null);
                if (result.ok) {
                  setError(null);
                  setChecks(result.checks);
                } else {
                  setChecks(null);
                  setError(result.error);
                }
              })
            }
          >
            {text.check}
          </Button>
          {checks && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFile(null);
                if (input.current) input.current.value = "";
                reset();
              }}
            >
              {text.another}
            </Button>
          )}
        </div>
      </div>

      <details className="rounded-xl border border-line bg-surface p-4 text-sm shadow-card">
        <summary className="cursor-pointer font-extrabold text-ink">{text.columnsTitle}</summary>
        <dl className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-[auto_1fr]">
          {columns.map(([name, about]) => (
            <div key={name} className="contents">
              <dt className="font-bold text-ink">
                <code>{name}</code>
              </dt>
              <dd className="text-muted">{about}</dd>
            </div>
          ))}
        </dl>
      </details>

      {error && <FormAlert tone="error">{error}</FormAlert>}
      {done && <FormAlert tone="success">{done}</FormAlert>}

      {checks && (
        <>
          <p role="status" className={problems > 0 ? "text-sm font-bold text-danger" : "text-sm font-bold text-ink"}>
            {text.summary(checks.length - problems, problems)}
          </p>
          <DataTable caption={text.resultTitle} sortable={false}>
            <THead>
              <Th>{text.table.row}</Th>
              <Th>{text.table.item}</Th>
              <Th>{text.table.what}</Th>
              <Th>{text.table.problem}</Th>
            </THead>
            <TBody>
              {checks.map((check) => (
                <Tr key={check.line}>
                  <Td label={text.table.row}>{check.line}</Td>
                  <Td label={text.table.item} className="font-bold text-ink">
                    {check.label}
                  </Td>
                  <Td label={text.table.what}>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant={check.action === "create" ? "blue" : check.action === "update" ? "brand" : "soon"}>
                        {text.actions[check.action]}
                      </Badge>
                      {check.notes.join(", ")}
                    </span>
                  </Td>
                  <Td label={text.table.problem} className="font-bold text-danger">
                    {check.error}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </DataTable>
          {problems === 0 && actionable > 0 && (
            <div className="max-sm:*:w-full">
              <Button
                type="button"
                loading={pending}
                onClick={() =>
                  send(applyInventoryImportAction, (result) => {
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setChecks(result.checks);
                    if (result.applied) {
                      setError(null);
                      setDone(text.done(result.applied.updated, result.applied.created));
                      setFile(null);
                      if (input.current) input.current.value = "";
                    }
                  })
                }
              >
                {pending ? text.applying : text.apply(actionable)}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
