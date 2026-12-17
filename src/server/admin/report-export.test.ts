import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { resetAuthData } from "../../../tests/setup/auth";
import { makeAdmin } from "../../../tests/setup/orders";
import { parseReportTypes, reportExport } from "./report-export";
import { resolveRange } from "./reports";

const range = resolveRange({ from: "2026-11-01", to: "2026-11-07" }, new Date("2026-11-07T10:00:00+05:30"));
let admin: string;

beforeEach(async () => {
  await resetAuthData(db);
  admin = await makeAdmin(db);
});
afterAll(() => db.$disconnect());

describe("parseReportTypes", () => {
  it("keeps known types in a fixed order and drops the rest", () => {
    expect(parseReportTypes(["sales,orders", "bogus", "coins"])).toEqual(["orders", "sales", "coins"]);
    expect(parseReportTypes([])).toEqual([]);
  });
});

describe("reportExport", () => {
  it("gives one type as a CSV and logs it", async () => {
    const result = await reportExport(admin, ["status"], range);
    expect(result.contentType).toContain("text/csv");
    expect(result.fileName).toBe("saatvik-vaidya-status-2026-11-01_to_2026-11-07.csv");
    expect(String(result.body)).toContain("Status,Orders");
    expect(await db.adminLog.count({ where: { action: "export.report" } })).toBe(1);
  });

  it("gives several types as a ZIP of CSVs", async () => {
    const result = await reportExport(admin, ["sales", "coins", "orders"], range);
    expect(result.contentType).toBe("application/zip");
    expect(result.fileName).toMatch(/^saatvik-vaidya-reports-\d{4}-\d{2}-\d{2}\.zip$/);
    const bytes = result.body as Uint8Array;
    expect(String.fromCharCode(bytes[0]!, bytes[1]!)).toBe("PK");
    const text = new TextDecoder().decode(bytes);
    for (const type of ["sales", "coins", "orders"]) expect(text).toContain(`saatvik-vaidya-${type}-2026-11-01_to_2026-11-07.csv`);
  });
});
