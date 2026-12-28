import { NextResponse, type NextRequest } from "next/server";
import { exportMessageList } from "@/server/admin/export";
import { userFiltersSchema } from "@/server/admin/users";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/users/message-list?...: a CSV of the members the current users
 * filters match who agreed to promotional messages (A10). Opted-out members
 * are always left out. Users-area admins only; anyone else gets a 404. The
 * export is written to the admin log.
 */
export async function GET(request: NextRequest) {
  const notFound = () => new NextResponse("Not found", { status: 404 });
  const session = await getAdminSession("users");
  if (!session) return notFound();
  const filters = userFiltersSchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  try {
    const { csv, fileName } = await exportMessageList(session.user.id, filters);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Admin message list export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
