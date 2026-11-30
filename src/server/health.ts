// Is this site's database ready? Used by GET /api/health and the start-up log
// (src/instrumentation.ts), so a live site whose tables were never created
// says so plainly instead of answering every page with a bare 500.
//
// Only counts leave this module: no host, database name or error text.

export type DatabaseState =
  | "ok"
  | "unreachable"
  | "tables-missing"
  | "migrations-pending"
  | "not-seeded";

export type HealthReport = {
  ok: boolean;
  database: DatabaseState;
  migrations: { applied: number; expected: number | null };
};

/** Runs one SQL statement that returns a single number in column `n`. */
export type CountQuery = (sql: string) => Promise<number>;

export const healthSql = {
  tables:
    "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN ('_prisma_migrations', 'UserType')",
  applied:
    "SELECT COUNT(*) AS n FROM `_prisma_migrations` WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL",
  // The seed's "customer" type, not any row: a migration adds "student" itself.
  userTypes: "SELECT COUNT(*) AS n FROM `UserType` WHERE `key` = 'customer'",
} as const;

/** The number of migrations this build ships with (set in next.config.mjs). */
export function expectedMigrations(value = process.env.APP_MIGRATION_COUNT): number | null {
  const count = Number(value);
  return Number.isInteger(count) && count > 0 ? count : null;
}

export async function checkDatabase(
  count: CountQuery,
  expected: number | null = expectedMigrations(),
): Promise<HealthReport> {
  const report = (database: DatabaseState, applied = 0): HealthReport => ({
    ok: database === "ok",
    database,
    migrations: { applied, expected },
  });

  try {
    const tables = await count(healthSql.tables);
    if (tables < 2) return report("tables-missing");
    const applied = await count(healthSql.applied);
    if (expected !== null && applied < expected) return report("migrations-pending", applied);
    if ((await count(healthSql.userTypes)) === 0) return report("not-seeded", applied);
    return report("ok", applied);
  } catch {
    return report("unreachable");
  }
}

/** One plain-English line for the server log; null when all is well. */
export function healthProblem(report: HealthReport): string | null {
  switch (report.database) {
    case "ok":
      return null;
    case "unreachable":
      return "The database can't be reached. Check DATABASE_URL (user, password, host and database name) in the app's settings.";
    case "tables-missing":
      return "The database has no tables yet. Set RUN_DB_SETUP=true (with DATABASE_URL and STORAGE_DIR) in the app's settings and redeploy.";
    case "migrations-pending":
      return `The database tables are out of date (${report.migrations.applied} of ${report.migrations.expected} updates applied). Set RUN_DB_SETUP=true and redeploy.`;
    case "not-seeded":
      return "The database tables exist but the starting content was never loaded. Set RUN_DB_SETUP=true and redeploy.";
  }
}
