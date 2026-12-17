import { NextResponse, type NextRequest } from "next/server";
import { backupSections, buildBackup, type BackupSection } from "@/server/admin/backup";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/backup/export?sections=categories,courses,posts: a JSON backup of
 * the chosen parts. Super admins only (the "database" area); anyone else gets
 * a 404. Each export is written to the admin log.
 */
export async function GET(request: NextRequest) {
  const session = await getAdminSession("database");
  if (!session) return new NextResponse("Not found", { status: 404 });
  const wanted = request.nextUrl.searchParams.getAll("sections").flatMap((v) => v.split(","));
  const sections = backupSections.filter((s): s is BackupSection => wanted.includes(s));
  if (sections.length === 0) return new NextResponse("Choose what to back up", { status: 400 });
  try {
    const { json, fileName } = await buildBackup(sections, session.user.id);
    return new NextResponse(json, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Backup export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
