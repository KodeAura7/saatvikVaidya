import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { resolveRange } from "@/server/admin/reports";
import { resetAuthData } from "../../../tests/setup/auth";
import { makeAdmin } from "../../../tests/setup/orders";
import { importTrafficCsv, parseTrafficKinds, trafficCsv } from "./traffic-csv";

const now = new Date("2026-11-07T10:00:00+05:30");
const header = "Day,Type,Key,Views,Visitors";
let admin: string;

beforeEach(async () => {
  await db.pageView.deleteMany();
  await db.pageViewDaily.deleteMany();
  await resetAuthData(db);
  admin = await makeAdmin(db);
});
afterAll(() => db.$disconnect());

const lines = (csv: string) => csv.replace(/^﻿/, "").trimEnd().split("\r\n");

describe("parseTrafficKinds", () => {
  it("keeps known types in a fixed order and drops the rest", () => {
    expect(parseTrafficKinds(["path,section", "nope", "total"])).toEqual(["total", "section", "path"]);
    expect(parseTrafficKinds([])).toEqual([]);
  });
});

describe("traffic CSV import and export", () => {
  it("round-trips the chosen types", async () => {
    const csv = `${header}\r\n2026-06-01,total,all,10,4\r\n2026-06-01,section,shop,6,3\r\n2026-06-01,device,mobile,9,4\r\n`;
    expect(await importTrafficCsv(admin, csv, ["total", "section", "device"], now)).toMatchObject({
      ok: true,
      imported: 3,
    });
    const range = resolveRange({ from: "2026-06-01", to: "2026-06-01" }, now);
    const all = await trafficCsv(admin, range, ["total", "section", "device"], now);
    expect(lines(all.csv)).toEqual([header, "2026-06-01,device,mobile,9,4", "2026-06-01,section,shop,6,3", "2026-06-01,total,all,10,4"]);
    const some = await trafficCsv(admin, range, ["section"], now);
    expect(lines(some.csv)).toEqual([header, "2026-06-01,section,shop,6,3"]);
    expect(some.fileName).toBe("saatvik-vaidya-traffic-section-2026-06-01_to_2026-06-01.csv");
    expect(await db.adminLog.count({ where: { action: { in: ["export.traffic", "import.traffic"] } } })).toBe(3);
  });

  it("only loads the types chosen, and replaces existing figures", async () => {
    await db.pageViewDaily.create({ data: { day: "2026-06-01", kind: "section", key: "shop", views: 1, visitors: 1 } });
    const csv = `${header}\r\n2026-06-01,section,shop,6,3\r\n2026-06-01,device,mobile,9,4\r\n`;
    const result = await importTrafficCsv(admin, csv, ["section"], now);
    expect(result).toMatchObject({ ok: true, imported: 1, skippedKind: 1 });
    expect(await db.pageViewDaily.findMany()).toEqual([
      expect.objectContaining({ kind: "section", key: "shop", views: 6, visitors: 3 }),
    ]);
  });

  it("skips recent days and bad rows, and rejects wrong files", async () => {
    const csv = `${header}\r\n2026-11-01,total,all,5,2\r\nnot-a-day,total,all,5,2\r\n2026-06-01,total,all,-1,2\r\n2026-06-01,total,all,7,2\r\n`;
    expect(await importTrafficCsv(admin, csv, ["total"], now)).toMatchObject({
      ok: true,
      imported: 1,
      skippedRecent: 1,
      skippedInvalid: 2,
    });
    expect((await importTrafficCsv(admin, "a,b\r\n1,2\r\n", ["total"], now)).ok).toBe(false);
    expect((await importTrafficCsv(admin, `${header}\r\n`, ["total"], now)).ok).toBe(false);
    expect((await importTrafficCsv(admin, csv, [], now)).ok).toBe(false);
  });
});
