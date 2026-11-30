import { NextResponse } from "next/server";
import { databaseHealth } from "@/server/health-db";

// Is the site's database ready? Public on purpose: after a deploy the owner
// (or a monitor) opens /api/health and sees "ok", or which set-up step is
// missing. It answers counts only: no host, database name or error text.
export const dynamic = "force-dynamic";

export async function GET() {
  const report = await databaseHealth();
  return NextResponse.json(report, {
    status: report.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
