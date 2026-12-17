"use client";

import { useActionState } from "react";
import { importTrafficAction, type TrafficImportState } from "@/app/admin/traffic/actions";
import { SubmitButton } from "@/components/admin/submit-button";
import { TypeChecklist, type TypeOption } from "@/components/admin/type-checklist";
import { traffic as text } from "@/content/traffic";

/** The "Import CSV" form on the Traffic page: a file, the types to load, a confirmation. */
export function TrafficImport({ options }: { options: readonly TypeOption[] }) {
  const [state, action] = useActionState<TrafficImportState | null, FormData>(importTrafficAction, null);
  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-1.5 text-sm font-bold text-ink">
        {text.data.importFile}
        <input
          type="file"
          name="file"
          accept=".csv,text/csv"
          required
          className="min-h-11 rounded-md border border-line bg-surface px-3 py-2 text-sm font-normal"
        />
      </label>
      <TypeChecklist
        name="types"
        legend={text.data.importPick}
        options={options}
        allLabel={text.data.all}
        noneLabel={text.data.none}
      />
      <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
        <input type="checkbox" name="confirm" value="yes" required className="size-5 accent-brand" />
        {text.data.confirm}
      </label>
      <div>
        <SubmitButton>{text.data.importButton}</SubmitButton>
      </div>
      {state ? (
        <div
          role={state.ok ? "status" : "alert"}
          className={`rounded-lg border px-4 py-3 text-sm ${state.ok ? "border-brand bg-surface text-ink" : "border-danger text-danger"}`}
        >
          <p className="font-bold">{state.message}</p>
          {state.notes?.length ? (
            <ul className="mt-2 grid gap-1">
              {state.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
