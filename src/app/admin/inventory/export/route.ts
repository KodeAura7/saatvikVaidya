import { NextResponse, type NextRequest } from "next/server";
import { filterB2b, parseB2bFilters, parseB2cFilters, readB2bOverview, readB2cMatching } from "@/server/admin/inventory";
import { b2bCsv, b2cCsv, inventoryCsvName, logInventoryExport } from "@/server/admin/inventory-io";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/inventory/export?scope=b2c|b2b[&all=1]: a CSV of the inventory
 * list with the filters in the address (or every item with `all=1`), in the
 * format of the inventory CSV import. Inventory admins only; anyone else gets
 * a 404. Each export is written to the admin log.
 */
export async function GET(request: NextRequest) {
  const session = await getAdminSession("inventory");
  const scope = request.nextUrl.searchParams.get("scope");
  if (!session || (scope !== "b2c" && scope !== "b2b")) return new NextResponse("Not found", { status: 404 });
  const everything = request.nextUrl.searchParams.get("all") === "1";
  const params = everything ? {} : Object.fromEntries(request.nextUrl.searchParams.entries());
  try {
    let csv: string;
    let rows: number;
    if (scope === "b2c") {
      const { filtered } = await readB2cMatching(parseB2cFilters(params));
      csv = b2cCsv(filtered);
      rows = filtered.length;
    } else {
      const { allComponents } = filterB2b(await readB2bOverview(), parseB2bFilters(params));
      csv = b2bCsv(allComponents);
      rows = allComponents.length;
    }
    await logInventoryExport(scope, rows, session.user.id);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${inventoryCsvName(scope)}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Inventory CSV export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
