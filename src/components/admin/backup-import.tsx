"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/admin/submit-button";
import { importBackupAction, type BackupImportState } from "@/app/admin/backup/actions";
import { backup as copy } from "@/content/backup";
import { backupSections } from "@/lib/backup-sections";

/** The "Load a backup" form: a file, the parts to load, a confirmation. */
export function BackupImport() {
  const [state, action] = useActionState<BackupImportState | null, FormData>(importBackupAction, null);
  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-1.5 text-sm font-bold text-ink">
        {copy.importFile}
        <input
          type="file"
          name="file"
          accept=".json,application/json"
          required
          className="min-h-11 rounded-md border border-line bg-surface px-3 py-2 text-sm font-normal"
        />
      </label>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-bold text-ink">{copy.importPick}</legend>
        {backupSections.map((s) => (
          <label key={s} className="flex min-h-11 items-center gap-3 text-sm text-ink">
            <input type="checkbox" name="sections" value={s} defaultChecked className="size-5 accent-brand" />
            {copy.sections[s].title}
          </label>
        ))}
      </fieldset>
      <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
        <input type="checkbox" name="confirm" value="yes" required className="size-5 accent-brand" />
        {copy.confirm}
      </label>
      <div>
        <SubmitButton>{copy.importButton}</SubmitButton>
      </div>
      {state ? (
        <div
          role={state.ok ? "status" : "alert"}
          className={`rounded-lg border px-4 py-3 text-sm ${state.ok ? "border-brand bg-surface text-ink" : "border-danger text-danger"}`}
        >
          <p className="font-bold">{state.message}</p>
          {state.rows?.length ? (
            <ul className="mt-2 grid gap-1">
              {state.rows.map((r) => (
                <li key={r.label}>
                  {r.label}: {r.text}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
