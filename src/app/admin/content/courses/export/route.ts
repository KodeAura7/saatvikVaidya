import { NextResponse } from "next/server";
import { coursesJson } from "@/server/admin/course-transfer";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/content/courses/export: every course and its tabs as a JSON
 * file that "Import" reads. Content admins only; anyone else gets a 404.
 */
export async function GET() {
  const session = await getAdminSession("content");
  if (!session) return new NextResponse("Not found", { status: 404 });
  try {
    const { json, fileName } = await coursesJson(session.user.id);
    return new NextResponse(json, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Course export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
