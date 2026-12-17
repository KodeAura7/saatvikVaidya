"use server";

import { revalidatePath } from "next/cache";
import { backup as copy } from "@/content/backup";
import {
  backupSections,
  importBackup,
  MAX_BACKUP_BYTES,
  parseBackup,
  sectionsIn,
  type BackupSection,
} from "@/server/admin/backup";
import { requireAdmin } from "@/server/auth/session";

export type BackupImportState = {
  ok: boolean;
  message: string;
  rows?: { label: string; text: string }[];
};

/** Loads an uploaded backup file. Super admins only; all-or-nothing. */
export async function importBackupAction(
  _prev: BackupImportState | null,
  formData: FormData,
): Promise<BackupImportState> {
  const { user } = await requireAdmin("database", "/admin/backup");
  const e = copy.errors;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: e.noFile };
  if (file.size > MAX_BACKUP_BYTES) return { ok: false, message: e.tooBig };
  if (formData.get("confirm") !== "yes") return { ok: false, message: e.confirm };

  const picked = backupSections.filter((s): s is BackupSection => formData.getAll("sections").includes(s));
  if (picked.length === 0) return { ok: false, message: e.noSections };

  const parsed = parseBackup(await file.text());
  if (!parsed.ok) {
    if (parsed.message === "notJson") return { ok: false, message: e.notJson };
    if (parsed.message === "notBackup") return { ok: false, message: e.notBackup };
    return { ok: false, message: e.bad(parsed.message.slice(4)) };
  }
  const present = sectionsIn(parsed.backup);
  const toLoad = picked.filter((s) => present.includes(s));
  if (toLoad.length === 0) return { ok: false, message: e.nothingInFile };

  try {
    const result = await importBackup(parsed.backup, toLoad, user.id);
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: copy.resultTitle,
      rows: Object.entries(result).map(([name, r]) => ({
        label: copy.tables[name] ?? name,
        text: copy.resultRow(r.created, r.updated, r.skipped),
      })),
    };
  } catch (error) {
    console.error("Backup import failed.", error);
    return { ok: false, message: e.failed };
  }
}
