import { NextResponse, type NextRequest } from "next/server";
import { reportFiltersSchema, resolveRange } from "@/server/admin/reports";
import { parseTrafficKinds, trafficCsv } from "@/server/analytics/traffic-csv";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/traffic/export?types=section&types=path&from=&to=: the day-by-day
 * traffic figures for the period as a CSV, limited to the chosen types.
 * Reports admins only; anyone else gets a 404. Each export is logged.
 */
export async function GET(request: NextRequest) {
  const notFound = () => new NextResponse("Not found", { status: 404 });
  const session = await getAdminSession("reports");
  const kinds = parseTrafficKinds(request.nextUrl.searchParams.getAll("types"));
  if (!session || kinds.length === 0) return notFound();
  const range = resolveRange(reportFiltersSchema.parse(Object.fromEntries(request.nextUrl.searchParams)));
  try {
    const { csv, fileName } = await trafficCsv(session.user.id, range, kinds);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Traffic CSV export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
