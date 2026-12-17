import type { Metadata } from "next";
import { Download } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { BackupImport } from "@/components/admin/backup-import";
import { backup as copy } from "@/content/backup";
import { backupSections } from "@/lib/backup-sections";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.metaTitle };

/** Download a JSON backup of categories, courses and Dr. Talk, or load one. */
export default async function AdminBackupPage() {
  await requireAdmin("database", "/admin/backup");
  return (
    <>
      <AdminPageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <h2 className="text-lg font-bold text-ink">{copy.exportTitle}</h2>
          <p className="mt-1 text-small text-muted">{copy.exportHelp}</p>
          {/* A plain GET form: the browser downloads the file the route sends. */}
          <form action="/admin/backup/export" method="get" className="mt-4 grid gap-3">
            <ExportBoxes />
            <div>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-bold text-white hover:opacity-90"
              >
                <Download aria-hidden className="size-4" />
                {copy.exportButton}
              </button>
            </div>
          </form>
        </section>
        <section className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <h2 className="text-lg font-bold text-ink">{copy.importTitle}</h2>
          <p className="mt-1 text-small text-muted">{copy.importHelp}</p>
          <div className="mt-4">
            <BackupImport />
          </div>
        </section>
      </div>
      <ul className="mt-6 grid gap-1 text-small text-muted">
        {copy.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}

function ExportBoxes() {
  // One "sections" value, comma joined by the checkboxes' own repeated names:
  // the route reads `sections=a&sections=b` as well as `a,b`.
  return (
    <fieldset className="grid gap-2">
      {backupSections.map((s) => (
        <label key={s} className="flex items-start gap-3 text-sm text-ink">
          <input type="checkbox" name="sections" value={s} defaultChecked className="mt-0.5 size-5 accent-brand" />
          <span>
            <span className="block font-bold">{copy.sections[s].title}</span>
            <span className="text-small text-muted">{copy.sections[s].body}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
