import { describe, expect, it } from "vitest";
import { checkDatabase, expectedMigrations, healthProblem, healthSql } from "@/server/health";

/** A fake database answering each health query with a fixed count. */
function fake(counts: Partial<Record<keyof typeof healthSql, number | Error>>) {
  return async (sql: string) => {
    const key = (Object.keys(healthSql) as (keyof typeof healthSql)[]).find((k) => healthSql[k] === sql);
    const value = key ? counts[key] : undefined;
    if (value instanceof Error) throw value;
    return value ?? 0;
  };
}

describe("checkDatabase", () => {
  it("is ok when tables, migrations and seed data are all there", async () => {
    const report = await checkDatabase(fake({ tables: 2, applied: 38, userTypes: 5 }), 38);
    expect(report).toEqual({ ok: true, database: "ok", migrations: { applied: 38, expected: 38 } });
    expect(healthProblem(report)).toBeNull();
  });

  it("says unreachable when the first query fails, without the error text", async () => {
    const report = await checkDatabase(fake({ tables: new Error("Access denied for user 'u1'@'host'") }), 38);
    expect(report.database).toBe("unreachable");
    expect(report.ok).toBe(false);
    expect(JSON.stringify(report)).not.toContain("Access denied");
  });

  it("says tables-missing on an empty database", async () => {
    const report = await checkDatabase(fake({ tables: 0 }), 38);
    expect(report.database).toBe("tables-missing");
    expect(healthProblem(report)).toContain("RUN_DB_SETUP=true");
  });

  it("says migrations-pending when fewer updates ran than the build ships", async () => {
    const report = await checkDatabase(fake({ tables: 2, applied: 30, userTypes: 5 }), 38);
    expect(report).toMatchObject({ database: "migrations-pending", migrations: { applied: 30, expected: 38 } });
    expect(healthProblem(report)).toContain("30 of 38");
  });

  it("says not-seeded when the starting content was never loaded", async () => {
    const report = await checkDatabase(fake({ tables: 2, applied: 38, userTypes: 0 }), 38);
    expect(report.database).toBe("not-seeded");
  });

  it("skips the migration count when the build didn't record one", async () => {
    const report = await checkDatabase(fake({ tables: 2, applied: 1, userTypes: 5 }), null);
    expect(report.database).toBe("ok");
  });
});

describe("expectedMigrations", () => {
  it("reads a positive whole number, else null", () => {
    expect(expectedMigrations("38")).toBe(38);
    expect(expectedMigrations(undefined)).toBeNull();
    expect(expectedMigrations("abc")).toBeNull();
    expect(expectedMigrations("0")).toBeNull();
  });
});
