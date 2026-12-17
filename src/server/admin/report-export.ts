import "server-only";
import { db } from "@/server/db";
import { logAdminAction } from "./audit";
import { zipTextFiles } from "./csv-zip";
import { ordersCsv, rupees, toCsv, usersCsv } from "./export";
import { istDay, readReports, type ReportRange } from "./reports";

// Reports export (/admin/reports): the admin picks which kinds of record go
// into the download. One kind is a CSV; several are a ZIP of one CSV each.

export const reportExportTypes = [
  "orders",
  "users",
  "sales",
  "status",
  "top-products",
  "new-users",
  "coins",
] as const;
export type ReportExportType = (typeof reportExportTypes)[number];

/** Types that list people, so they need the users area as well. */
export const usersAreaTypes: readonly ReportExportType[] = ["users"];

export function parseReportTypes(values: readonly string[]): ReportExportType[] {
  const wanted = new Set(values.flatMap((value) => value.split(",")).map((value) => value.trim()));
  return reportExportTypes.filter((type) => wanted.has(type));
}

async function summaryCsv(type: Exclude<ReportExportType, "orders" | "users">, range: ReportRange): Promise<string> {
  const reports = await readReports(range);
  switch (type) {
    case "sales":
      return toCsv(
        ["Period", "Orders", "Sales (INR)"],
        reports.sales.buckets.map((bucket) => [bucket.key, bucket.orders, rupees(bucket.paise)]),
      );
    case "status":
      return toCsv(
        ["Status", "Orders"],
        reports.ordersByStatus.map((row) => [row.status, row.count]),
      );
    case "top-products":
      return toCsv(
        ["Product", "Type", "Units", "Amount (INR)"],
        reports.topProducts.map((row) => [row.name, row.kind, row.units, rupees(row.paise)]),
      );
    case "new-users":
      return toCsv(
        ["Account type", "New users"],
        reports.newUsers.byType.map((row) => [row.label, row.count]),
      );
    case "coins":
      return toCsv(
        ["Figure", "Coins"],
        [
          ["Issued", reports.coins.issued],
          ["Redeemed", reports.coins.redeemed],
          ["Taken back", reports.coins.takenBack],
        ],
      );
  }
}

/**
 * Builds the download for the chosen types and logs it. The caller has
 * checked the admin may see every one of `types`.
 */
export async function reportExport(
  actorId: string,
  types: readonly ReportExportType[],
  range: ReportRange,
): Promise<{ body: Uint8Array | string; fileName: string; contentType: string }> {
  const files: { name: string; text: string }[] = [];
  for (const type of types) {
    let text: string;
    if (type === "orders" || type === "users") {
      const built = await (type === "orders" ? ordersCsv(range) : usersCsv(range));
      text = built.csv;
    } else {
      text = await summaryCsv(type, range);
    }
    files.push({ name: `saatvik-vaidya-${type}-${range.from}_to_${range.to}.csv`, text });
  }
  await db.$transaction((tx) =>
    logAdminAction(tx, {
      actorId,
      action: "export.report",
      resource: "Export",
      resourceId: types.join(","),
      note: `${types.join(", ")}; ${range.from} to ${range.to}`,
    }),
  );
  if (files.length === 1) {
    return { body: files[0].text, fileName: files[0].name, contentType: "text/csv; charset=utf-8" };
  }
  return {
    body: zipTextFiles(files),
    fileName: `saatvik-vaidya-reports-${istDay(new Date())}.zip`,
    contentType: "application/zip",
  };
}
