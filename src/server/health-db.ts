import "server-only";
import { db } from "@/server/db";
import { checkDatabase, type HealthReport } from "@/server/health";

/** The health report for this site's own database (src/server/health.ts). */
export function databaseHealth(): Promise<HealthReport> {
  return checkDatabase(async (sql) => {
    const rows = await db.$queryRawUnsafe<{ n: number | bigint | string }[]>(sql);
    return Number(rows[0]?.n ?? 0);
  });
}
