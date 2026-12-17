"use server";

import { revalidatePath } from "next/cache";
import { traffic as text } from "@/content/traffic";
import {
  importTrafficCsv,
  parseTrafficKinds,
  TRAFFIC_IMPORT_MAX_BYTES,
} from "@/server/analytics/traffic-csv";
import { requireAdmin } from "@/server/auth/session";

export type TrafficImportState = { ok: boolean; message: string; notes?: string[] };

/** Loads an exported traffic CSV into the daily totals. Reports admins only. */
export async function importTrafficAction(
  _prev: TrafficImportState | null,
  formData: FormData,
): Promise<TrafficImportState> {
  const { user } = await requireAdmin("reports", "/admin/traffic");
  const e = text.data.errors;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: e.noFile };
  if (file.size > TRAFFIC_IMPORT_MAX_BYTES) return { ok: false, message: e.tooLarge };
  if (formData.get("confirm") !== "yes") return { ok: false, message: e.confirm };
  const kinds = parseTrafficKinds(formData.getAll("types").map(String));
  if (kinds.length === 0) return { ok: false, message: e.noTypes };

  let csv: string;
  try {
    csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return { ok: false, message: e.encoding };
  }
  try {
    const result = await importTrafficCsv(user.id, csv, kinds);
    if (!result.ok) return { ok: false, message: result.error };
    revalidatePath("/admin/traffic");
    const notes = [
      result.skippedKind && text.data.skipped.kind(result.skippedKind),
      result.skippedRecent && text.data.skipped.recent(result.skippedRecent),
      result.skippedInvalid && text.data.skipped.invalid(result.skippedInvalid),
    ].filter((note): note is string => Boolean(note));
    return { ok: true, message: text.data.done(result.imported), notes };
  } catch (error) {
    console.error("Traffic CSV import failed.", error);
    return { ok: false, message: e.failed };
  }
}
