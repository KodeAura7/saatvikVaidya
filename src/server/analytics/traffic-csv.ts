import "server-only";
import { traffic as text } from "@/content/traffic";
import { db } from "@/server/db";
import { logAdminAction } from "@/server/admin/audit";
import { toCsv } from "@/server/admin/export";
import { parseCsv } from "@/server/brand/import";
import type { ReportRange } from "@/server/admin/reports";
import { addDays, rawCutoffDay, trafficFigures, type Kind } from "./page-views";

// Traffic export and import (/admin/traffic). The file holds the day-by-day
// figures behind the report: one row per day, kind and key. An exported file
// can be loaded back. Only days older than the raw page-view rows are loaded
// (they live in PageViewDaily); recent days are counted from live rows.

export const trafficKinds = ["total", "section", "path", "audience", "device"] as const satisfies readonly Kind[];
export const trafficHeader = ["Day", "Type", "Key", "Views", "Visitors"] as const;
export const TRAFFIC_IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const TRAFFIC_IMPORT_MAX_ROWS = 50_000;

export function parseTrafficKinds(values: readonly string[]): Kind[] {
  const wanted = new Set(values.flatMap((value) => value.split(",")).map((value) => value.trim()));
  return trafficKinds.filter((kind) => wanted.has(kind));
}

export async function trafficCsv(
  actorId: string,
  range: ReportRange,
  kinds: readonly Kind[],
  now = new Date(),
): Promise<{ csv: string; fileName: string }> {
  const figures = (await trafficFigures(range, now))
    .filter((figure) => kinds.includes(figure.kind))
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) || a.kind.localeCompare(b.kind) || a.key.localeCompare(b.key),
    );
  const csv = toCsv(
    trafficHeader,
    figures.map((figure) => [figure.day, figure.kind, figure.key, figure.views, figure.visitors]),
  );
  await db.$transaction((tx) =>
    logAdminAction(tx, {
      actorId,
      action: "export.traffic",
      resource: "Export",
      resourceId: "traffic",
      note: `${figures.length} rows (${kinds.join(", ")}), ${range.from} to ${range.to}`,
    }),
  );
  const label = kinds.length === trafficKinds.length ? "all" : kinds.join("-");
  return { csv, fileName: `saatvik-vaidya-traffic-${label}-${range.from}_to_${range.to}.csv` };
}

export type TrafficImportResult =
  | { ok: true; imported: number; skippedKind: number; skippedRecent: number; skippedInvalid: number }
  | { ok: false; error: string };

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const count = (value: string) => (/^\d{1,9}$/.test(value.trim()) ? Number(value) : null);

/**
 * Loads rows from a traffic CSV into the daily totals. Replaces any figure
 * for the same day, kind and key. Rows of other kinds than `kinds`, rows
 * with bad values, and days still counted from live rows are skipped (and
 * counted in the result).
 */
export async function importTrafficCsv(
  actorId: string,
  csv: string,
  kinds: readonly Kind[],
  now = new Date(),
): Promise<TrafficImportResult> {
  if (kinds.length === 0) return { ok: false, error: text.data.errors.noTypes };
  if (new TextEncoder().encode(csv).byteLength > TRAFFIC_IMPORT_MAX_BYTES) {
    return { ok: false, error: text.data.errors.tooLarge };
  }
  if (csv.includes("\u0000")) return { ok: false, error: text.data.errors.encoding };
  const [header, ...rows] = parseCsv(csv.replace(/^﻿/, ""));
  const columns = (header ?? []).map((cell) => cell.trim().toLowerCase());
  const at = Object.fromEntries(trafficHeader.map((name) => [name, columns.indexOf(name.toLowerCase())]));
  if (Object.values(at).some((index) => index < 0)) {
    return { ok: false, error: text.data.errors.columns(trafficHeader.join(", ")) };
  }
  if (rows.length === 0) return { ok: false, error: text.data.errors.empty };
  if (rows.length > TRAFFIC_IMPORT_MAX_ROWS) {
    return { ok: false, error: text.data.errors.tooMany(TRAFFIC_IMPORT_MAX_ROWS) };
  }

  const cutoff = rawCutoffDay(now);
  const chosen = new Set<string>(kinds);
  const latest = addDays(cutoff, -1);
  const data = new Map<string, { day: string; kind: string; key: string; views: number; visitors: number }>();
  let skippedKind = 0;
  let skippedRecent = 0;
  let skippedInvalid = 0;
  for (const row of rows) {
    const day = (row[at.Day] ?? "").trim();
    const kind = (row[at.Type] ?? "").trim().toLowerCase();
    const key = (row[at.Key] ?? "").trim();
    const views = count(row[at.Views] ?? "");
    const visitors = count(row[at.Visitors] ?? "");
    if (!(trafficKinds as readonly string[]).includes(kind)) {
      skippedInvalid += 1;
      continue;
    }
    if (!chosen.has(kind)) {
      skippedKind += 1;
      continue;
    }
    if (!dayPattern.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)) || !key || key.length > 191 || views === null || visitors === null) {
      skippedInvalid += 1;
      continue;
    }
    if (day > latest) {
      skippedRecent += 1;
      continue;
    }
    data.set(`${day}|${kind}|${key}`, { day, kind, key, views, visitors });
  }
  const values = [...data.values()];
  if (values.length > 0) {
    await db.$transaction(async (tx) => {
      for (let i = 0; i < values.length; i += 1000) {
        const batch = values.slice(i, i + 1000);
        await tx.pageViewDaily.deleteMany({
          where: { OR: batch.map(({ day, kind, key }) => ({ day, kind, key })) },
        });
        await tx.pageViewDaily.createMany({ data: batch });
      }
      await logAdminAction(tx, {
        actorId,
        action: "import.traffic",
        resource: "Export",
        resourceId: "traffic",
        note: `${values.length} rows (${kinds.join(", ")})`,
      });
    });
  }
  return { ok: true, imported: values.length, skippedKind, skippedRecent, skippedInvalid };
}
