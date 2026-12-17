import { NextResponse, type NextRequest } from "next/server";
import { parseReportTypes, reportExport, usersAreaTypes } from "@/server/admin/report-export";
import { reportFiltersSchema, resolveRange } from "@/server/admin/reports";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/reports/export?types=orders&types=sales&from=&to=: the chosen
 * kinds of record for the period. One kind is a CSV, several are a ZIP of
 * CSVs. Reports admins only; the customer list also needs the users area.
 * Anyone else gets a 404. Each download is written to the admin log.
 */
export async function GET(request: NextRequest) {
  const notFound = () => new NextResponse("Not found", { status: 404 });
  const types = parseReportTypes(request.nextUrl.searchParams.getAll("types"));
  if (types.length === 0) return notFound();
  const session = await getAdminSession("reports");
  if (!session) return notFound();
  if (types.some((type) => usersAreaTypes.includes(type)) && !(await getAdminSession("users"))) return notFound();

  const range = resolveRange(reportFiltersSchema.parse(Object.fromEntries(request.nextUrl.searchParams)));
  try {
    const { body, fileName, contentType } = await reportExport(session.user.id, types, range);
    return new NextResponse(body as BodyInit, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Admin report export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
