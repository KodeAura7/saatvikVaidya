import { NextResponse, type NextRequest } from "next/server";
import { productsCsv } from "@/server/admin/product-export";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/catalogue/export?line=top|brand: a CSV of every product on that
 * line, in the format of the product CSV import. Catalogue admins only;
 * anyone else gets a 404. Each export is written to the admin log.
 */
export async function GET(request: NextRequest) {
  const session = await getAdminSession("catalogue");
  const line = request.nextUrl.searchParams.get("line");
  if (!session || (line !== "top" && line !== "brand")) return new NextResponse("Not found", { status: 404 });
  try {
    const { csv, fileName } = await productsCsv(line, session.user.id);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Product CSV export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
